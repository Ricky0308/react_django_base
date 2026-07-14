from django.contrib import admin
from .models import User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("firebase_uid", "is_active", "is_staff")
    search_fields = ("firebase_uid",)
