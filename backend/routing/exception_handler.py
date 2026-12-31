from typing import Any

from rest_framework.exceptions import Throttled, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

from .clients.errors import UpstreamError, UpstreamErrorCode

STATUS_BY_CODE = {
    UpstreamErrorCode.NO_ROUTE: 422,
    UpstreamErrorCode.NO_FORECAST: 422,
    UpstreamErrorCode.RATE_LIMITED: 503,
    UpstreamErrorCode.TIMEOUT: 504,
}


def handle_exception(exc: Exception, context: dict[str, Any]) -> Response | None:
    """Give every expected failure one JSON shape with a message fit for the user."""
    if isinstance(exc, UpstreamError):
        return _error(exc.code, exc.message, STATUS_BY_CODE.get(exc.code, 502))
    if isinstance(exc, ValidationError):
        return _error("invalid", _first_message(exc.detail), exc.status_code)
    if isinstance(exc, Throttled):
        response = _error("throttled", "Too many requests. Try again in a minute.", exc.status_code)
        response["Retry-After"] = str(round(exc.wait or 60))
        return response
    return exception_handler(exc, context)


def _error(code: str, message: str, status: int) -> Response:
    return Response({"error": {"code": code, "message": message}}, status=status)


def _first_message(detail: Any) -> str:  # noqa: ANN401
    while isinstance(detail, dict | list) and detail:
        detail = next(iter(detail.values())) if isinstance(detail, dict) else detail[0]
    return str(detail)
