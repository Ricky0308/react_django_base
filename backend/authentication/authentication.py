from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model
from firebase_admin import auth as firebase_auth

from config.firebase import initialize_firebase_admin, get_firebase_session_cookie_settings

User = get_user_model()

class FirebaseSessionAuthentication(BaseAuthentication):
    def authenticate(self, request):
        if request.path.startswith('/swagger/') or request.path.startswith('/redoc/'):
            return None

        session_cookie_name = get_firebase_session_cookie_settings()["name"]
        session_cookie = request.COOKIES.get(session_cookie_name)
        if not session_cookie:
            return None

        initialize_firebase_admin()
        try:
            decoded_claims = firebase_auth.verify_session_cookie(session_cookie, check_revoked=True)
        except Exception as exc:
            raise AuthenticationFailed("Invalid Firebase session cookie.") from exc

        if not decoded_claims.get("email_verified", False):
            raise AuthenticationFailed("Email verification is required.")

        firebase_uid = decoded_claims.get("uid")
        if not firebase_uid:
            raise AuthenticationFailed("Firebase session cookie is missing uid.")

        user, _ = User.objects.get_or_create(firebase_uid=firebase_uid)
        return (user, decoded_claims)

    def authenticate_header(self, request):
        return get_firebase_session_cookie_settings()["name"]
