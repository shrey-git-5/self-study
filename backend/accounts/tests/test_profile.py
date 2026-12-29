from collections.abc import Callable

import pytest
from django.test import Client

from accounts.models import User

pytestmark = pytest.mark.django_db
URL = "/api/v1/account/profile/"


def test_name_can_be_changed_but_not_the_address(
    client: Client, make_user: Callable[..., User]
) -> None:
    user = make_user(name="Asha")
    client.force_login(user)
    body = {"name": "Asha Verma", "email": "other@example.com", "is_staff": True}
    response = client.patch(URL, body, "application/json")
    assert response.json() == {"name": "Asha Verma", "email": user.email}
    user.refresh_from_db()
    assert not user.is_staff
    assert client.patch(URL, {"name": " "}, "application/json").status_code == 400
