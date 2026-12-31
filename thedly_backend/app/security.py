from datetime import datetime, timedelta, timezone
from typing import Literal

import bcrypt
import jwt
from bson import ObjectId
from fastapi import Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.exceptions import GoogleAuthError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from app.config import settings
from app.db import users

_bearer = HTTPBearer(auto_error=False)
_google_request = google_requests.Request()

SessionMethod = Literal["password", "google"]

RESET_MINUTES = 30
_RESET_AUDIENCE = "password-reset"


# bcrypt is deliberately slow: run it off the event loop so other requests keep flowing. 10 rounds, because the
# default of 12 can take several seconds on a free server's small share of a CPU.
BCRYPT_ROUNDS = 10


async def hash_password(password: str) -> str:
    hashed = await run_in_threadpool(bcrypt.hashpw, password.encode(), bcrypt.gensalt(BCRYPT_ROUNDS))
    return hashed.decode()


async def verify_password(password: str, hashed: str) -> bool:
    raw = password.encode()
    # bcrypt refuses more than 72 bytes, and no saved password is that long.
    return len(raw) <= 72 and await run_in_threadpool(bcrypt.checkpw, raw, hashed.encode())


def _sign(user: dict, lifetime: timedelta, **claims) -> str:
    """JWT bound to the user's token_version, so bumping the version invalidates it."""
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user["_id"]), "tv": user.get("token_version", 0), "iat": now, "exp": now + lifetime, **claims}
    return jwt.encode(payload, settings.jwt_secret_key, algorithm="HS256")


async def _user_from(token: str, audience: str | None = None) -> dict | None:
    """The user a valid token belongs to. A token made for one audience is refused for any other."""
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=["HS256"], audience=audience)
        user = await users.find_one({"_id": ObjectId(payload["sub"])})
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    if not user or payload.get("tv", 0) != user.get("token_version", 0):
        return None
    user["_session"] = payload.get("m", "password")
    return user


def create_token(user: dict, method: SessionMethod = "password") -> str:
    """Session token.

    `m` records how this session proved identity: a Google sign-in has verified the email,
    so it may set a new password without the old one.
    """
    return _sign(user, timedelta(days=settings.jwt_expire_days), m=method)


def create_reset_token(user: dict) -> str:
    """Token for the emailed reset link. Works once: setting a password bumps the token_version."""
    return _sign(user, timedelta(minutes=RESET_MINUTES), aud=_RESET_AUDIENCE)


async def user_from_reset_token(token: str) -> dict:
    user = await _user_from(token, _RESET_AUDIENCE)
    if not user:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "This reset link has expired or was already used. Please request a new one."
        )
    return user


async def verify_google_token(token: str) -> dict:
    """Verify a Firebase (Google sign-in) ID token and return its claims."""
    try:
        return await run_in_threadpool(
            id_token.verify_firebase_token, token, _google_request, settings.firebase_project_id,
            clock_skew_in_seconds=10,  # the server's clock may be slightly behind Google's
        )
    except (GoogleAuthError, ValueError) as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "We couldn’t confirm your Google sign-in. Please try again.") from exc


def public_user(user: dict) -> dict:
    has_password = bool(user.get("password_hash"))
    return {
        "id": str(user["_id"]),
        "name": user["name"],
        "email": user["email"],
        "avatar": user.get("avatar"),
        "phone": user.get("phone", ""),
        "location": user.get("location", ""),
        "bio": user.get("bio", ""),
        "interests": user.get("interests", []),
        "has_password": has_password,
        # Accounts without a password can only have been created through Google.
        "google": bool(user.get("google_linked")) or not has_password,
        "created_at": user.get("created_at"),
    }


async def optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> dict | None:
    return await _user_from(creds.credentials) if creds else None


async def current_user(user: dict | None = Depends(optional_user)) -> dict:
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in to continue")
    return user
