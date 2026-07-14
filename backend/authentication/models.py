from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from utils.primary_key import generate_secure_short_id


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, firebase_uid, password=None, **extra_fields):
        if not firebase_uid:
            raise ValueError("The firebase_uid must be set")

        user = self.model(firebase_uid=firebase_uid, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, firebase_uid, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(firebase_uid, password=password, **extra_fields)

    def create_superuser(self, firebase_uid, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self._create_user(firebase_uid, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.CharField(max_length=16, primary_key=True, default=generate_secure_short_id, editable=False)
    firebase_uid = models.CharField(max_length=128, unique=True)
    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    USERNAME_FIELD = "firebase_uid"
    REQUIRED_FIELDS = []

    objects = UserManager()

    def __str__(self):
        return self.firebase_uid
