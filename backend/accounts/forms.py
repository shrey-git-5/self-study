from typing import Any

from allauth.account.adapter import get_adapter
from django import forms
from django.http import HttpRequest
from django.utils import timezone

from accounts.models import User


class SignupForm(forms.Form):
    """Base class that allauth mixes into its sign-up inputs.

    allauth's API validates the new password without the person's details, which
    skips Django's check that it does not resemble them. Repeat the validation with them.
    """

    name = forms.CharField(max_length=User._meta.get_field("name").max_length)
    is_adult = forms.BooleanField(
        error_messages={"required": "Self Study is only for people aged 18 and over."}
    )

    def clean(self) -> dict[str, Any]:
        cleaned_data = super().clean() or self.cleaned_data
        email, password = cleaned_data.get("email"), cleaned_data.get("password")
        if email and password:
            try:
                get_adapter().clean_password(
                    password, user=User(email=email, name=cleaned_data.get("name", ""))
                )
            except forms.ValidationError as error:
                self.add_error("password", error)
        return cleaned_data

    def signup(self, request: HttpRequest, user: User) -> None:
        user.name = self.cleaned_data["name"]
        user.adult_confirmed_at = timezone.now()
        user.save(update_fields=["name", "adult_confirmed_at"])
