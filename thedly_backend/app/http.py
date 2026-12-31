"""The one client for calls to outside services (AI, email), so connections are reused."""

import httpx

# Seconds to wait for a connection, and for each next piece of an answer.
http = httpx.AsyncClient(timeout=20)
