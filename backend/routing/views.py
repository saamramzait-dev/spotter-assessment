from django.conf import settings
from django.core.cache import cache
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .clients.places import search_places
from .serializers import place_to_json

MIN_SEARCH_LENGTH = 3
PLACES_CACHE_SECONDS = 24 * 60 * 60


class HealthView(APIView):
    def get(self, request: Request) -> Response:
        return Response({"status": "ok"})


class PlacesView(APIView):
    throttle_scope = "places"

    def get(self, request: Request) -> Response:
        text = " ".join(request.query_params.get("q", "").lower().split())[:200]
        if len(text) < MIN_SEARCH_LENGTH:
            return Response({"places": []})
        places = cache.get_or_set(
            f"places:{text.encode().hex()}"[:250],
            lambda: search_places(text, settings.ORS_API_KEY),
            PLACES_CACHE_SECONDS,
        )
        return Response({"places": [place_to_json(place) for place in places]})
