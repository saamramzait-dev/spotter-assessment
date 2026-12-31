from django.conf import settings
from django.core.cache import cache
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .clients.places import search_places
from .corridor_weather import corridor_weather
from .serializers import (
    CorridorRequestSerializer,
    TripRequestSerializer,
    corridor_to_json,
    place_to_json,
    plan_to_json,
)
from .trip_planner import plan_trip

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


class TripPlanView(APIView):
    throttle_scope = "trip-plan"

    def post(self, request: Request) -> Response:
        serializer = TripRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        plan = plan_trip(serializer.to_trip())
        data = serializer.validated_data
        return Response(plan_to_json(plan, data["origin"], data["destination"]))


class CorridorWeatherView(APIView):
    throttle_scope = "corridor-weather"

    def post(self, request: Request) -> Response:
        serializer = CorridorRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(corridor_to_json(corridor_weather(**serializer.validated_data)))
