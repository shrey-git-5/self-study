from typing import Any

from allauth.account.adapter import get_adapter
from django import forms
from django.http import HttpRequest

from accounts.models import User


class SignupForm(forms.Form):
    """Base class that allauth mixes into its sign-up inputs.

    allauth's API validates the new password without the email address, which skips
    Django's check that the two are not similar. Repeat the validation with it.
    """

    def clean(self) -> dict[str, Any]:
        cleaned_data = super().clean() or self.cleaned_data
        email, password = cleaned_data.get("email"), cleaned_data.get("password")
        if email and password:
            try:
                get_adapter().clean_password(password, user=User(email=email))
            except forms.ValidationError as error:
                self.add_error("password", error)
        return cleaned_data

    def signup(self, request: HttpRequest, user: User) -> None:
        """Required by allauth. There are no extra fields to save."""
