from enum import StrEnum


class UpstreamErrorCode(StrEnum):
    TIMEOUT = "timeout"
    UNREACHABLE = "unreachable"
    RATE_LIMITED = "rate_limited"
    BAD_KEY = "bad_key"
    NO_ROUTE = "no_route"
    NO_FORECAST = "no_forecast"
    BAD_RESPONSE = "bad_response"


class UpstreamError(Exception):
    """A third-party service failed. `message` is safe to show to the user."""

    def __init__(self, service: str, code: UpstreamErrorCode, message: str) -> None:
        super().__init__(message)
        self.service = service
        self.code = code
        self.message = message
