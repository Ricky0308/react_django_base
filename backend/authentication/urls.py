from django.urls import path
from .views import (
    AuthUserViewSet,
    EmailChangeConfirmView,
    EmailChangeView,
    FirebaseSessionLoginView,
    FirebaseSessionLogoutView,
    FirebaseSessionUserView,
    SignOutView,
    TokenObtainView,
    TokenRefresh,
    UserActivationView,
    UserDeleteView,
    UserInfoView,
    UserSignUpView,
    UserUpdateView,
    PasswordResetView,
    PasswordResetConfirmView,
)
from rest_framework.routers import DefaultRouter


urlpatterns = [
    path('token/', TokenObtainView.as_view()),
    path('token/refresh/', TokenRefresh.as_view()), 
    path('session-login/', FirebaseSessionLoginView.as_view(), name='session-login'),
    path('session-logout/', FirebaseSessionLogoutView.as_view(), name='session-logout'),
    path('session-user/', FirebaseSessionUserView.as_view(), name='session-user'),
    
    path('sign-up/', UserSignUpView.as_view(), name='sign-up'),
    path('user-activate/<str:uidb64>/<str:token>/', UserActivationView.as_view(), name='user-activate'),
    path('password-reset/', PasswordResetView.as_view(), name='password-reset'),
    path('password-reset-confirm/', PasswordResetConfirmView.as_view(), name='password-reset-confirm'),
    path('sign-out/', SignOutView.as_view(), name='sign-out'),
    path('user-delete/', UserDeleteView.as_view(), name='user-delete'),
    path('user-info/', UserInfoView.as_view(), name='user-info'),
    path('reset-email/', EmailChangeView.as_view(), name='reset-email'),
    path('reset-email-confirm/<str:uidb64>/<str:token>/', EmailChangeConfirmView.as_view(), name='reset-email-confirm'),
    path('user-info/update/', UserUpdateView.as_view(), name='user-update'),
]

router = DefaultRouter()
router.register(r"user", AuthUserViewSet, basename='')
urlpatterns += router.urls
