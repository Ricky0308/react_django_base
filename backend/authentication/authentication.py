from django.utils.http import urlsafe_base64_decode
from django.utils.encoding import  force_str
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

        firebase_uid = decoded_claims.get("uid")
        if not firebase_uid:
            raise AuthenticationFailed("Firebase session cookie is missing uid.")

        user, _ = User.objects.get_or_create(firebase_uid=firebase_uid)
        return (user, None)

    def authenticate_header(self, request):
        return get_firebase_session_cookie_settings()["name"]
    
class UserActivationAuthentication(BaseAuthentication):
    def authenticate(self, request):
        kwargs = request.parser_context["kwargs"]
        uidb64 = kwargs.get('uidb64')
        token = kwargs.get('token')

        if uidb64 and token:
            try:
                decoded_uid = urlsafe_base64_decode(uidb64)
                id = force_str(decoded_uid)
                user = User.objects.get(id=id)
                if user:
                    return (user, None)
                else:
                    raise AuthenticationFailed('Invalid activation token')
            except (TypeError, ValueError, OverflowError, User.DoesNotExist):
                raise AuthenticationFailed('Invalid user ID')
        return None
