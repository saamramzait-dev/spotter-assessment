"""US address and place search, from openrouteservice's Pelias geocoder."""

from dataclasses import dataclass

from routing.domain.models import Coordinate

from .http import bad_response, request_json

SERVICE = "Address search"
AUTOCOMPLETE_URL = "https://api.heigit.org/pelias/v1/autocomplete"
MAX_RESULTS = 6


@dataclass(frozen=True, slots=True)
class Place:
    id: str
    name: str
    position: Coordinate


def search_places(text: str, api_key: str) -> list[Place]:
    status, body = request_json(
        SERVICE,
        "GET",
        AUTOCOMPLETE_URL,
        headers={"Authorization": api_key},
        params={
            "text": text,
            "boundary.country": "US",
            "layers": "address,venue,street,locality,borough,postalcode",
            "size": MAX_RESULTS,
        },
    )
    if status != 200:
        raise bad_response(SERVICE)
    try:
        return [
            Place(
                id=feature["properties"]["gid"],
                name=feature["properties"]["label"].removesuffix(", USA"),
                position=Coordinate(
                    lat=feature["geometry"]["coordinates"][1],
                    lon=feature["geometry"]["coordinates"][0],
                ),
            )
            for feature in body["features"]
        ]
    except (KeyError, IndexError, TypeError, AttributeError) as exc:
        raise bad_response(SERVICE) from exc
