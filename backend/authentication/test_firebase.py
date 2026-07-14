from unittest.mock import patch, sentinel

from django.core.exceptions import ImproperlyConfigured
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.test import SimpleTestCase, TestCase, override_settings

from authentication.serializers import UserSerializer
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
        """Firebase 設定が欠けている場合に明確な設定エラーを返す。"""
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
        """Firebase Admin 初期化時に settings の値が credentials へ渡される。"""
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
        """session cookie 用の設定値をまとめて取得できる。"""
        self.assertEqual(
            get_firebase_session_cookie_settings(),
            {
                "name": "custom_session",
                "max_age": 3600,
                "secure": False,
                "samesite": "None",
            },
        )


class FirebaseUserModelTests(TestCase):
    def setUp(self):
        self.user_model = get_user_model()

    def test_user_model_can_be_created_with_firebase_uid(self):
        """firebase_uid だけで最小 User を作成できる。"""
        user = self.user_model.objects.create_user(firebase_uid="firebase-user-1")

        self.assertEqual(user.firebase_uid, "firebase-user-1")
        self.assertTrue(user.has_usable_password() is False)

    def test_duplicate_firebase_uid_is_rejected(self):
        """同じ firebase_uid の重複作成は拒否される。"""
        self.user_model.objects.create_user(firebase_uid="firebase-user-1")

        with self.assertRaises(IntegrityError):
            self.user_model.objects.create_user(firebase_uid="firebase-user-1")

    def test_user_serializer_only_exposes_firebase_identity_fields(self):
        """UserSerializer は Firebase 識別に必要な項目だけを返す。"""
        user = self.user_model.objects.create_user(firebase_uid="firebase-user-1")
        serialized = UserSerializer(user).data

        self.assertEqual(set(serialized.keys()), {"id", "firebase_uid"})
        self.assertNotIn("email", serialized)
        self.assertNotIn("username", serialized)
