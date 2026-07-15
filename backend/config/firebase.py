from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

import firebase_admin
from firebase_admin import credentials


REQUIRED_FIREBASE_SETTINGS = (
    "FIREBASE_PROJECT_ID",
    "FIREBASE_CLIENT_EMAIL",
    "FIREBASE_PRIVATE_KEY",
)


def _get_missing_settings():
    return [name for name in REQUIRED_FIREBASE_SETTINGS if not getattr(settings, name, None)]


def get_firebase_credentials_dict():
    missing_settings = _get_missing_settings()
    if missing_settings:
        missing = ", ".join(missing_settings)
        raise ImproperlyConfigured(f"Missing Firebase settings: {missing}")

    return {
        "type": "service_account",
        "project_id": settings.FIREBASE_PROJECT_ID,
        "client_email": settings.FIREBASE_CLIENT_EMAIL,
        "private_key": settings.FIREBASE_PRIVATE_KEY.replace("\\n", "\n"),
        "token_uri": settings.FIREBASE_TOKEN_URI,
    }


def get_firebase_session_cookie_settings():
    return {
        "name": settings.FIREBASE_SESSION_COOKIE_NAME,
        "max_age": settings.FIREBASE_SESSION_COOKIE_MAX_AGE,
        "secure": settings.FIREBASE_SESSION_COOKIE_SECURE,
        "samesite": settings.FIREBASE_SESSION_COOKIE_SAMESITE,
    }


def initialize_firebase_admin():
    if firebase_admin._apps:
        return firebase_admin.get_app()

    firebase_credentials = credentials.Certificate(get_firebase_credentials_dict())
    return firebase_admin.initialize_app(
        firebase_credentials,
        {"projectId": settings.FIREBASE_PROJECT_ID},
    )
