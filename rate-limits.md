# HubSpot API Rate Limiting

When an API returns a 429 response,
check the Retry-After header.

If no Retry-After header is provided,
use exponential backoff with jitter.

# Authentication

Access tokens must be refreshed when
they expire using the refresh token.