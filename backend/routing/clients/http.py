"""Shared HTTP call that turns every transport failure into an UpstreamError."""

from typing import Any

import httpx

from .errors import UpstreamError, UpstreamErrorCode

TIMEOUT = httpx.Timeout(20.0, connect=5.0)


def request_json(service: str, method: str, url: str, **kwargs: Any) -> tuple[int, Any]:  # noqa: ANN401
    """Return (status, parsed body). Callers interpret service-specific 4xx responses."""
    try:
        response = httpx.request(method, url, timeout=TIMEOUT, **kwargs)
    except httpx.TimeoutException as exc:
        raise UpstreamError(
            service, UpstreamErrorCode.TIMEOUT, f"{service} took too long to respond."
        ) from exc
    except httpx.HTTPError as exc:
        raise UpstreamError(
            service, UpstreamErrorCode.UNREACHABLE, f"{service} could not be reached."
        ) from exc

    if response.status_code == 429:
        raise UpstreamError(
            service,
            UpstreamErrorCode.RATE_LIMITED,
            f"{service} is limiting requests. Try again in a minute.",
        )
    if response.status_code in (401, 403):
        raise UpstreamError(
            service, UpstreamErrorCode.BAD_KEY, f"{service} rejected the server's API key."
        )
    try:
        return response.status_code, response.json()
    except ValueError as exc:
        raise bad_response(service) from exc


def bad_response(service: str) -> UpstreamError:
    return UpstreamError(
        service, UpstreamErrorCode.BAD_RESPONSE, f"{service} returned an unexpected response."
    )
