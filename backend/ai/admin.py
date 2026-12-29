from django.contrib import admin
from django.http import HttpRequest

from ai.models import AIUsage, DailySpend, GenerationJob


class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj: object = None) -> bool:
        return False

    def has_delete_permission(self, request: HttpRequest, obj: object = None) -> bool:
        return False


@admin.register(DailySpend)
class DailySpendAdmin(ReadOnlyAdmin):
    list_display = ("day", "spent_usd", "reserved_usd")
    ordering = ("-day",)


@admin.register(GenerationJob)
class GenerationJobAdmin(ReadOnlyAdmin):
    list_display = ("created_at", "kind", "status", "error_code", "user")
    list_filter = ("status", "kind")
    list_select_related = ("user",)
    ordering = ("-created_at",)


@admin.register(AIUsage)
class AIUsageAdmin(ReadOnlyAdmin):
    list_display = ("created_at", "model", "input_tokens", "output_tokens", "cost_usd", "user")
    list_select_related = ("user",)
    ordering = ("-created_at",)
