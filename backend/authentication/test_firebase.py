from unittest.mock import patch, sentinel
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import IntegrityError
from django.test import SimpleTestCase, TestCase, override_settings
from django.urls import reverse
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.test import APIRequestFactory
from rest_framework.views import APIView
from rest_framework.exceptions import AuthenticationFailed

from authentication.authentication import FirebaseSessionAuthentication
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
        FIREBASE_TOKEN_URI="https://oauth2.googleapis.com/token",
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
                "token_uri": "https://oauth2.googleapis.com/token",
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

    def test_simplejwt_settings_are_removed(self):
        """settings.py から SimpleJWT 前提の設定が除去されている。"""
        self.assertNotIn("rest_framework_simplejwt", settings.INSTALLED_APPS)
        self.assertFalse(hasattr(settings, "SIMPLE_JWT"))
        self.assertFalse(hasattr(settings, "ACCESS_TOKEN_LIFETIME"))
        self.assertFalse(hasattr(settings, "REFRESH_TOKEN_LIFETIME"))

    def test_cors_settings_allow_credentials_for_frontend(self):
        """CORS 設定が credentials 付きリクエストを許可している。"""
        self.assertTrue(settings.CORS_ALLOW_CREDENTIALS)
        self.assertIn("http://localhost:5173", settings.CORS_ALLOWED_ORIGINS)
        self.assertIn("http://localhost:5173", settings.CSRF_TRUSTED_ORIGINS)

    def test_session_login_throttle_rate_is_configured(self):
        """session-login 用の rate limit 設定が settings から参照できる。"""
        self.assertEqual(
            settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["firebase_session_login"],
            settings.FIREBASE_SESSION_LOGIN_THROTTLE_RATE,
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


class ProtectedFirebaseView(APIView):
    authentication_classes = [FirebaseSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"firebase_uid": request.user.firebase_uid})


class FirebaseSessionAuthenticationTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.authentication = FirebaseSessionAuthentication()
        self.user_model = get_user_model()

    @patch("authentication.authentication.initialize_firebase_admin")
    @patch("authentication.authentication.firebase_auth.verify_session_cookie")
    def test_valid_session_cookie_restores_request_user(
        self,
        verify_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """有効な session cookie で request.user を復元できる。"""
        verify_session_cookie_mock.return_value = {"uid": "firebase-user-1", "email_verified": True}
        request = self.factory.get("/protected")
        request.COOKIES[settings.FIREBASE_SESSION_COOKIE_NAME] = "valid-session-cookie"

        response = ProtectedFirebaseView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {"firebase_uid": "firebase-user-1"})
        self.assertTrue(self.user_model.objects.filter(firebase_uid="firebase-user-1").exists())
        initialize_firebase_admin_mock.assert_called_once()
        verify_session_cookie_mock.assert_called_once_with("valid-session-cookie", check_revoked=True)

    @patch("authentication.authentication.initialize_firebase_admin")
    @patch("authentication.authentication.firebase_auth.verify_session_cookie")
    def test_authentication_get_or_create_reuses_existing_user(
        self,
        verify_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """同じ uid の既存 User があれば再利用する。"""
        self.user_model.objects.create_user(firebase_uid="firebase-user-1")
        verify_session_cookie_mock.return_value = {"uid": "firebase-user-1", "email_verified": True}
        request = self.factory.get("/protected")
        request.COOKIES[settings.FIREBASE_SESSION_COOKIE_NAME] = "valid-session-cookie"

        user, _ = self.authentication.authenticate(request)

        self.assertEqual(user.firebase_uid, "firebase-user-1")
        self.assertEqual(self.user_model.objects.filter(firebase_uid="firebase-user-1").count(), 1)
        initialize_firebase_admin_mock.assert_called_once()

    @patch("authentication.authentication.initialize_firebase_admin")
    @patch("authentication.authentication.firebase_auth.verify_session_cookie")
    def test_missing_cookie_returns_none(
        self,
        verify_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """session cookie がない場合は未認証として扱う。"""
        request = self.factory.get("/protected")

        result = self.authentication.authenticate(request)

        self.assertIsNone(result)
        initialize_firebase_admin_mock.assert_not_called()
        verify_session_cookie_mock.assert_not_called()

    @patch("authentication.authentication.initialize_firebase_admin")
    @patch("authentication.authentication.firebase_auth.verify_session_cookie", side_effect=Exception("invalid"))
    def test_invalid_cookie_raises_authentication_failed(
        self,
        verify_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """無効な session cookie の場合は認証エラーになる。"""
        request = self.factory.get("/protected")
        request.COOKIES[settings.FIREBASE_SESSION_COOKIE_NAME] = "invalid-session-cookie"

        with self.assertRaises(AuthenticationFailed):
            self.authentication.authenticate(request)

        initialize_firebase_admin_mock.assert_called_once()
        verify_session_cookie_mock.assert_called_once_with("invalid-session-cookie", check_revoked=True)

    @patch("authentication.authentication.initialize_firebase_admin")
    @patch("authentication.authentication.firebase_auth.verify_session_cookie")
    def test_unverified_email_cookie_raises_authentication_failed(
        self,
        verify_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """メール未確認の session cookie は認証を拒否する。"""
        verify_session_cookie_mock.return_value = {
            "uid": "firebase-user-1",
            "email_verified": False,
        }
        request = self.factory.get("/protected")
        request.COOKIES[settings.FIREBASE_SESSION_COOKIE_NAME] = "valid-session-cookie"

        with self.assertRaises(AuthenticationFailed):
            self.authentication.authenticate(request)

        initialize_firebase_admin_mock.assert_called_once()
        verify_session_cookie_mock.assert_called_once_with("valid-session-cookie", check_revoked=True)


class FirebaseSessionApiTests(TestCase):
    def setUp(self):
        self.user_model = get_user_model()
        self.session_cookie_name = settings.FIREBASE_SESSION_COOKIE_NAME
        self.session_login_url = reverse("session-login")
        self.session_logout_url = reverse("session-logout")
        self.session_user_url = reverse("session-user")
        self.csrf_token = "test-csrf-token"
        cache.clear()

    def _csrf_headers(self):
        self.client.cookies[settings.CSRF_COOKIE_NAME] = self.csrf_token
        return {settings.CSRF_HEADER_NAME: self.csrf_token}

    @patch("authentication.views.initialize_firebase_admin")
    @patch("authentication.views.firebase_auth.create_session_cookie")
    @patch("authentication.views.firebase_auth.verify_id_token")
    def test_session_login_returns_cookie_for_valid_id_token(
        self,
        verify_id_token_mock,
        create_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """有効な ID token で session cookie を発行できる。"""
        verify_id_token_mock.return_value = {
            "uid": "firebase-user-1",
            "email_verified": True,
            "email": "user@example.com",
        }
        create_session_cookie_mock.return_value = "firebase-session-cookie"

        response = self.client.post(
            self.session_login_url,
            {"id_token": "valid-id-token"},
            **self._csrf_headers(),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "id": str(self.user_model.objects.get(firebase_uid="firebase-user-1").id),
                "firebase_uid": "firebase-user-1",
                "email": "user@example.com",
            },
        )
        self.assertTrue(self.user_model.objects.filter(firebase_uid="firebase-user-1").exists())
        self.assertIn(self.session_cookie_name, response.cookies)
        self.assertEqual(response.cookies[self.session_cookie_name].value, "firebase-session-cookie")
        self.assertTrue(response.cookies[self.session_cookie_name]["httponly"])
        self.assertEqual(
            response.cookies[self.session_cookie_name]["samesite"],
            settings.FIREBASE_SESSION_COOKIE_SAMESITE,
        )
        self.assertEqual(
            int(response.cookies[self.session_cookie_name]["max-age"]),
            settings.FIREBASE_SESSION_COOKIE_MAX_AGE,
        )
        initialize_firebase_admin_mock.assert_called_once()
        verify_id_token_mock.assert_called_once_with("valid-id-token")
        create_session_cookie_mock.assert_called_once_with(
            "valid-id-token",
            expires_in=timedelta(seconds=settings.FIREBASE_SESSION_COOKIE_MAX_AGE),
        )

    @patch("authentication.views.initialize_firebase_admin")
    @patch("authentication.views.firebase_auth.create_session_cookie")
    @patch("authentication.views.firebase_auth.verify_id_token")
    def test_session_login_rejects_unverified_email(
        self,
        verify_id_token_mock,
        create_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """メール未確認の ID token には session cookie を発行しない。"""
        verify_id_token_mock.return_value = {
            "uid": "firebase-user-1",
            "email_verified": False,
        }

        response = self.client.post(
            self.session_login_url,
            {"id_token": "valid-id-token"},
            **self._csrf_headers(),
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(
            response.json(),
            {
                "code": "EMAIL_NOT_VERIFIED",
                "detail": "Email verification is required.",
            },
        )
        initialize_firebase_admin_mock.assert_called_once()
        verify_id_token_mock.assert_called_once_with("valid-id-token")
        create_session_cookie_mock.assert_not_called()

    @patch("authentication.views.initialize_firebase_admin")
    @patch("authentication.views.firebase_auth.verify_id_token", side_effect=Exception("invalid"))
    def test_session_login_rejects_invalid_id_token(
        self,
        verify_id_token_mock,
        initialize_firebase_admin_mock,
    ):
        """無効な ID token は認証エラーになる。"""
        response = self.client.post(
            self.session_login_url,
            {"id_token": "invalid-id-token"},
            **self._csrf_headers(),
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()["detail"], "Invalid Firebase ID token.")
        initialize_firebase_admin_mock.assert_called_once()
        verify_id_token_mock.assert_called_once_with("invalid-id-token")

    @patch("authentication.views.initialize_firebase_admin")
    @patch("authentication.views.firebase_auth.create_session_cookie", side_effect=Exception("session-cookie-failed"))
    @patch("authentication.views.firebase_auth.verify_id_token")
    def test_session_login_returns_500_when_session_cookie_creation_fails(
        self,
        verify_id_token_mock,
        create_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """session cookie 発行に失敗した場合は 500 を返す。"""
        verify_id_token_mock.return_value = {
            "uid": "firebase-user-1",
            "email_verified": True,
            "email": "user@example.com",
        }

        response = self.client.post(
            self.session_login_url,
            {"id_token": "valid-id-token"},
            **self._csrf_headers(),
        )

        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.json()["detail"], "Failed to create Firebase session.")
        initialize_firebase_admin_mock.assert_called_once()
        verify_id_token_mock.assert_called_once_with("valid-id-token")
        create_session_cookie_mock.assert_called_once()

    @patch("authentication.views.initialize_firebase_admin")
    @patch("authentication.views.firebase_auth.create_session_cookie")
    @patch("authentication.views.firebase_auth.verify_id_token")
    def test_session_login_reuses_existing_user(
        self,
        verify_id_token_mock,
        create_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """同じ uid の既存 User があれば再利用する。"""
        self.user_model.objects.create_user(firebase_uid="firebase-user-1")
        verify_id_token_mock.return_value = {"uid": "firebase-user-1", "email_verified": True}
        create_session_cookie_mock.return_value = "firebase-session-cookie"

        response = self.client.post(
            self.session_login_url,
            {"id_token": "valid-id-token"},
            **self._csrf_headers(),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.user_model.objects.filter(firebase_uid="firebase-user-1").count(), 1)
        initialize_firebase_admin_mock.assert_called_once()

    @patch("authentication.authentication.initialize_firebase_admin")
    @patch("authentication.authentication.firebase_auth.verify_session_cookie")
    def test_session_user_returns_firebase_uid_for_authenticated_request(
        self,
        verify_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """認証済みの session-user は firebase_uid を返す。"""
        verify_session_cookie_mock.return_value = {
            "uid": "firebase-user-1",
            "email_verified": True,
            "email": "user@example.com",
        }
        self.client.cookies[self.session_cookie_name] = "valid-session-cookie"

        response = self.client.get(self.session_user_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "id": str(self.user_model.objects.get(firebase_uid="firebase-user-1").id),
                "firebase_uid": "firebase-user-1",
                "email": "user@example.com",
            },
        )
        initialize_firebase_admin_mock.assert_called_once()
        verify_session_cookie_mock.assert_called_once_with("valid-session-cookie", check_revoked=True)

    def test_session_user_returns_401_for_unauthenticated_request(self):
        """未認証の session-user は 401 を返す。"""
        response = self.client.get(self.session_user_url)

        self.assertEqual(response.status_code, 401)

    def test_session_logout_deletes_session_cookie(self):
        """session-logout は session cookie を削除する。"""
        self.client.cookies[self.session_cookie_name] = "valid-session-cookie"

        response = self.client.post(self.session_logout_url, **self._csrf_headers())

        self.assertEqual(response.status_code, 200)
        self.assertIn(self.session_cookie_name, response.cookies)
        self.assertEqual(response.cookies[self.session_cookie_name].value, "")
        self.assertEqual(str(response.cookies[self.session_cookie_name]["max-age"]), "0")

    @patch("authentication.views.initialize_firebase_admin")
    @patch("authentication.views.firebase_auth.create_session_cookie")
    @patch("authentication.views.firebase_auth.verify_id_token")
    def test_session_login_is_rate_limited(
        self,
        verify_id_token_mock,
        create_session_cookie_mock,
        initialize_firebase_admin_mock,
    ):
        """session-login は短時間の連続試行を rate limit で抑止する。"""
        verify_id_token_mock.return_value = {"uid": "firebase-user-1", "email_verified": True}
        create_session_cookie_mock.return_value = "firebase-session-cookie"

        with patch.dict(
            ScopedRateThrottle.THROTTLE_RATES,
            {"firebase_session_login": "2/minute"},
            clear=False,
        ):
            for _ in range(2):
                response = self.client.post(
                    self.session_login_url,
                    {"id_token": "valid-id-token"},
                    **self._csrf_headers(),
                )
                self.assertEqual(response.status_code, 200)

            response = self.client.post(
                self.session_login_url,
                {"id_token": "valid-id-token"},
                **self._csrf_headers(),
            )

        self.assertEqual(response.status_code, 429)
        self.assertEqual(verify_id_token_mock.call_count, 2)
        self.assertEqual(create_session_cookie_mock.call_count, 2)
        self.assertEqual(initialize_firebase_admin_mock.call_count, 2)


class FirebaseCleanupTests(SimpleTestCase):
    def test_legacy_auth_endpoints_return_404(self):
        """廃止した旧認証 endpoint は 404 になる。"""
        legacy_paths = [
            "/auth/token/",
            "/auth/token/refresh/",
            "/auth/sign-up/",
            "/auth/password-reset/",
            "/auth/password-reset-confirm/",
            "/auth/sign-out/",
            "/auth/user-delete/",
            "/auth/user-info/",
            "/auth/reset-email/",
            "/auth/reset-email-confirm/test/test/",
            "/auth/user-activate/test/test/",
            "/auth/user-info/update/",
        ]

        for path in legacy_paths:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 404)

    def test_backend_source_no_longer_depends_on_request_user_email_or_username(self):
        """backend で request.user.email と request.user.username 依存が残っていない。"""
        backend_root = Path(settings.BASE_DIR)
        python_files = backend_root.rglob("*.py")

        for path in python_files:
            if "migrations" in path.parts or path.name.endswith("_test.py") or path.name.startswith("test_"):
                continue

            source = path.read_text(encoding="utf-8")
            self.assertNotIn("request.user.email", source, msg=str(path))
            self.assertNotIn("request.user.username", source, msg=str(path))
