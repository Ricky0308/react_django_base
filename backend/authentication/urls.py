from django.urls import path
from .views import (
    AuthUserViewSet,
    FirebaseSessionLoginView,
    FirebaseSessionLogoutView,
    FirebaseSessionUserView,
)
from rest_framework.routers import DefaultRouter


urlpatterns = [
    path('session-login/', FirebaseSessionLoginView.as_view(), name='session-login'),
    path('session-logout/', FirebaseSessionLogoutView.as_view(), name='session-logout'),
    path('session-user/', FirebaseSessionUserView.as_view(), name='session-user'),
]

router = DefaultRouter()
router.register(r"user", AuthUserViewSet, basename='')
urlpatterns += router.urls
