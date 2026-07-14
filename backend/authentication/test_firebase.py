from unittest.mock import patch, sentinel

from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase, override_settings

from config.firebase import (
    get_firebase_credentials_dict,
    get_firebase_session_cookie_settings,
    initialize_firebase_admin,
)


class FirebaseConfigTests(SimpleTestCase):
    @override_settings(
        FIREBASE_PROJECT_ID=None,
        FIREBASE_CLIENT_EMAIL=None,
        FIREBASE_PRIVATE_KEY=None,
    )
    def test_missing_firebase_settings_raise_clear_error(self):
        with self.assertRaises(ImproperlyConfigured) as exc:
            get_firebase_credentials_dict()

        self.assertIn("Missing Firebase settings", str(exc.exception))
        self.assertIn("FIREBASE_PROJECT_ID", str(exc.exception))
        self.assertIn("FIREBASE_CLIENT_EMAIL", str(exc.exception))
        self.assertIn("FIREBASE_PRIVATE_KEY", str(exc.exception))

    @override_settings(
        FIREBASE_PROJECT_ID="demo-project",
        FIREBASE_CLIENT_EMAIL="firebase-adminsdk@example.com",
        FIREBASE_PRIVATE_KEY="line-1\\nline-2",
    )
    @patch("config.firebase.credentials.Certificate", return_value=sentinel.firebase_credentials)
    @patch("config.firebase.firebase_admin.initialize_app", return_value=sentinel.firebase_app)
    def test_initialize_firebase_admin_uses_settings_values(
        self,
        initialize_app_mock,
        certificate_mock,
    ):
        with patch("config.firebase.firebase_admin._apps", []):
            app = initialize_firebase_admin()

        self.assertIs(app, sentinel.firebase_app)
        certificate_mock.assert_called_once_with(
            {
                "type": "service_account",
                "project_id": "demo-project",
                "client_email": "firebase-adminsdk@example.com",
                "private_key": "line-1\nline-2",
            }
        )
        initialize_app_mock.assert_called_once_with(
            sentinel.firebase_credentials,
            {"projectId": "demo-project"},
        )

    @override_settings(
        FIREBASE_SESSION_COOKIE_NAME="custom_session",
        FIREBASE_SESSION_COOKIE_MAX_AGE=3600,
        FIREBASE_SESSION_COOKIE_SECURE=False,
        FIREBASE_SESSION_COOKIE_SAMESITE="None",
    )
    def test_session_cookie_settings_are_exposed(self):
        self.assertEqual(
            get_firebase_session_cookie_settings(),
            {
                "name": "custom_session",
                "max_age": 3600,
                "secure": False,
                "samesite": "None",
            },
        )
