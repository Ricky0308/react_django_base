from rest_framework import serializers
from django.contrib.auth import get_user_model

User = get_user_model()


class AuthUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "firebase_uid", "is_active", "is_staff"]
        read_only_fields = fields


class FirebaseSessionLoginSerializer(serializers.Serializer):
    id_token = serializers.CharField()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "firebase_uid"]
        read_only_fields = fields
