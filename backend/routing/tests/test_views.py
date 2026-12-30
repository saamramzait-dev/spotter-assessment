"""The endpoints end to end, with the third-party services mocked."""

from django.test import Client


def test_health(client: Client) -> None:
    assert client.get("/api/health/").json() == {"status": "ok"}
