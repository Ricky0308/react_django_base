import logging
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from firebase_admin import auth as firebase_auth
from rest_framework import status, viewsets
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from config.firebase import (
    get_firebase_session_cookie_settings,
    initialize_firebase_admin,
)
from config.permissions import IsAccessingOwnAccount

from .serializers import AuthUserSerializer, FirebaseSessionLoginSerializer

User = get_user_model()

# Initialize security logger
logger_security = logging.getLogger("security")


class FirebaseSessionLoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "firebase_session_login"

    @swagger_auto_schema(
        operation_description="Firebase ID token を検証して session cookie を発行する。",
        request_body=FirebaseSessionLoginSerializer,
        responses={
            200: openapi.Response(
                description="Session cookie issued.",
                examples={
                    "application/json": {
                        "firebase_uid": "firebase-user-1",
                    }
                },
            ),
            400: "Missing id token.",
            401: "Invalid Firebase ID token.",
            429: "Too many requests.",
        },
    )
    def post(self, request):
        serializer = FirebaseSessionLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        id_token = serializer.validated_data["id_token"]
        try:
            initialize_firebase_admin()
            decoded_claims = firebase_auth.verify_id_token(id_token)
        except Exception as exc:
            logger_security.warning("Failed to verify Firebase ID token: %s", exc)
            return Response(
                {"detail": "Invalid Firebase ID token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not decoded_claims.get("email_verified", False):
            return Response(
                {
                    "code": "EMAIL_NOT_VERIFIED",
                    "detail": "Email verification is required.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        session_cookie_settings = get_firebase_session_cookie_settings()
        try:
            session_cookie = firebase_auth.create_session_cookie(
                id_token,
                expires_in=timedelta(seconds=session_cookie_settings["max_age"]),
            )
        except Exception as exc:
            logger_security.exception("Failed to create Firebase session cookie: %s", exc)
            return Response(
                {"detail": "Failed to create Firebase session."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # firebaseのuidからユーザーを取得
        firebase_uid = decoded_claims.get("uid")
        if not firebase_uid:
            return Response(
                {"detail": "Firebase ID token is missing uid."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        user, _ = User.objects.get_or_create(firebase_uid=firebase_uid)
        response = Response(
            {
                "id": str(user.id),
                "firebase_uid": user.firebase_uid,
                "email": decoded_claims.get("email"),
            },
            status=status.HTTP_200_OK,
        )
        
        # userのリクエストにsession cookieを紐づける
        response.set_cookie(
            session_cookie_settings["name"],
            session_cookie,
            max_age=session_cookie_settings["max_age"],
            httponly=True,
            secure=session_cookie_settings["secure"],
            samesite=session_cookie_settings["samesite"],
        )
        return response


class FirebaseSessionLogoutView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        session_cookie_name = get_firebase_session_cookie_settings()["name"]
        response = Response(
            {"message": "Successfully signed out."},
            status=status.HTTP_200_OK,
        )
        response.delete_cookie(session_cookie_name)
        return response


class FirebaseSessionUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {
                "id": str(request.user.id),
                "firebase_uid": request.user.firebase_uid,
                "email": request.auth.get("email") if isinstance(request.auth, dict) else None,
            },
            status=status.HTTP_200_OK,
        )


class AuthUserViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAccessingOwnAccount, IsAdminUser]
    queryset = User.objects.all()
    serializer_class = AuthUserSerializer
    http_method_names = ["get", "patch"]

    def get_permissions(self):
        if self.action == "list":
            permission_classes = [IsAdminUser]
        else:
            permission_classes = [IsAccessingOwnAccount, IsAdminUser]
        return [permission() for permission in permission_classes]

    def get_queryset(self):
        return User.objects.all()

    def get_object(self):
        obj = get_object_or_404(self.get_queryset(), pk=self.kwargs["pk"])
        self.check_object_permissions(self.request, obj)
        return obj
