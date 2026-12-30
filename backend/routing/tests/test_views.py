"""The endpoints end to end, with the third-party services mocked."""

from collections.abc import Iterator

import pytest
import respx
from django.core.cache import cache
from django.test import Client

from routing.clients.places import AUTOCOMPLETE_URL


@pytest.fixture(autouse=True)
def _fresh_cache() -> Iterator[None]:
    cache.clear()
    yield
    cache.clear()


@respx.mock
def test_place_search_returns_us_places_and_caches_them(client: Client) -> None:
    call = respx.get(AUTOCOMPLETE_URL).respond(
        json={
            "features": [
                {
                    "properties": {"gid": "x:1", "label": "Denver, CO, USA"},
                    "geometry": {"coordinates": [-104.99, 39.74]},
                }
            ]
        }
    )

    first = client.get("/api/places/", {"q": "Denver"})
    client.get("/api/places/", {"q": "  denver "})

    assert first.json() == {
        "places": [{"id": "x:1", "name": "Denver, CO", "position": [-104.99, 39.74]}]
    }
    assert call.call_count == 1
    assert call.calls.last.request.url.params["boundary.country"] == "US"


def test_short_searches_are_not_sent(client: Client) -> None:
    assert client.get("/api/places/", {"q": "de"}).json() == {"places": []}


def test_health(client: Client) -> None:
    assert client.get("/api/health/").json() == {"status": "ok"}
