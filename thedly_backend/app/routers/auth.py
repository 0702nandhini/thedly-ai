from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError

from app.config import settings
from app.db import alerts, login_attempts, searches, users
from app.schemas import (
    DeleteAccountIn, ForgotPasswordIn, GoogleIn, LoginIn, PasswordIn, ProfileIn, RegisterIn, ResetPasswordIn,
    VerifyPasswordIn,
)
from app.security import (
    RESET_MINUTES, SessionMethod, create_reset_token, create_token, current_user, hash_password, public_user,
    user_from_reset_token, verify_google_token, verify_password,
)
from app.services.limits import limited
from app.services.mailer import notify

router = APIRouter(prefix="/auth", tags=["auth"])

MAX_FAILED_LOGINS = 5
LOCKOUT = timedelta(minutes=15)
# Checked when the email is unknown, so a miss takes as long as a wrong password (no account probing by timing).
_DUMMY_HASH = "$2b$10$2bmLA21Eb4sAfLqn.HEsBear64n0pl755QLVhWKSDKS8F1WemBj4a"
# On every route that checks a password or token, or sends an email.
GUARDED = [limited("auth", 30, timedelta(minutes=15))]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _session(user: dict, method: SessionMethod = "password") -> dict:
    return {"token": create_token(user, method), "user": {**public_user(user), "session": method}}


async def _update(user: dict, change: dict) -> dict:
    return await users.find_one_and_update({"_id": user["_id"]}, change, return_document=True)


async def _require_password(user: dict, password: str | None) -> None:
    """400, not 401, so the client keeps its session on a typo."""
    hashed = user.get("password_hash")
    if not (password and hashed and await verify_password(password, hashed)):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your current password is incorrect")


async def _confirm_identity(user: dict, password: str | None) -> None:
    """Sensitive actions need the current password, unless this session came from a Google sign-in
    (Google has just verified the email) or the account has no password yet."""
    if user.get("_session") != "google" and user.get("password_hash"):
        await _require_password(user, password)


async def _set_password(user: dict, new_password: str, **also_set) -> dict:
    """Save a new password, sign out every device and tell the owner by email."""
    had_password = bool(user.get("password_hash"))
    if had_password and await verify_password(new_password, user["password_hash"]):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a password different from your current one")
    updated = await _update(user, {
        "$set": {"password_hash": await hash_password(new_password), **also_set},
        "$inc": {"token_version": 1},
    })
    notify("security", updated, event="password_changed" if had_password else "password_set")
    return updated


# ── Brute-force protection ──────────────────────────────────
async def _ensure_not_locked(email: str) -> None:
    doc = await login_attempts.find_one({"_id": email})
    if doc and doc.get("locked_until") and doc["locked_until"] > _now():
        minutes = max(1, round((doc["locked_until"] - _now()).total_seconds() / 60))
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Too many failed attempts. Try again in {minutes} minute{'s' if minutes > 1 else ''}, "
            "or continue with Google.",
        )


async def _record_failure(email: str) -> int:
    """Count a failed sign-in; returns attempts left before the account is locked."""
    doc = await login_attempts.find_one_and_update(
        {"_id": email},
        {"$inc": {"count": 1}, "$set": {"expires_at": _now() + LOCKOUT}},
        upsert=True, return_document=True,
    )
    left = MAX_FAILED_LOGINS - doc["count"]
    if left <= 0:
        await login_attempts.update_one({"_id": email}, {"$set": {"locked_until": _now() + LOCKOUT, "count": 0}})
    return left


# ── Sign up / sign in ───────────────────────────────────────
async def _create_user(details: dict) -> dict:
    user = {**details, "wishlist": [], "token_version": 0, "created_at": _now()}
    try:
        await users.insert_one(user)  # adds the _id
    except DuplicateKeyError as exc:  # unique index on email also covers simultaneous sign-ups
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists. Try signing in.") from exc
    notify("welcome", user)
    return user


async def _link_google(user: dict, google: dict) -> dict:
    """Connect Google to an account. A password set before anyone proved they own the email is removed: it may
    belong to a stranger who signed up with this address first, and would let them into the account."""
    if not user.get("password_hash") or user.get("google_linked") or user.get("email_verified"):
        return await _update(user, {"$set": google})
    updated = await _update(user, {"$set": google, "$unset": {"password_hash": ""}, "$inc": {"token_version": 1}})
    notify("security", updated, event="password_removed")
    return updated


@router.post("/register", status_code=status.HTTP_201_CREATED, dependencies=GUARDED)
async def register(body: RegisterIn):
    password_hash = await hash_password(body.password)
    return _session(await _create_user({"name": body.name, "email": body.email.lower(), "password_hash": password_hash}))


@router.post("/login", dependencies=GUARDED)
async def login(body: LoginIn):
    email = body.email.lower()
    await _ensure_not_locked(email)
    user = await users.find_one({"email": email})

    if user and not user.get("password_hash"):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "This account uses Google sign-in. Continue with Google, then add a password in Profile → Security.",
        )
    valid = await verify_password(body.password, user["password_hash"] if user else _DUMMY_HASH)
    if not (user and valid):
        left = await _record_failure(email)
        hint = f" {left} attempt{'s' if left > 1 else ''} left before a 15-minute lock." if 0 < left <= 2 else ""
        if left <= 0:
            hint = " Sign-in is locked for 15 minutes."
            if user:
                notify("security", user, event="locked")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, f"Incorrect email or password.{hint}")

    await login_attempts.delete_one({"_id": email})
    return _session(user)


@router.post("/google", dependencies=GUARDED)
async def google_login(body: GoogleIn):
    claims = await verify_google_token(body.id_token)
    email = claims.get("email", "").lower()
    if not email or not claims.get("email_verified"):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Google account email is not verified")
    google = {"avatar": claims.get("picture"), "google_linked": True}
    if existing := await users.find_one({"email": email}):
        user = await _link_google(existing, google)
    else:
        name = claims.get("name") or email.split("@")[0]
        user = await _create_user({"name": name, "email": email, **google})
    await login_attempts.delete_one({"_id": email})  # proving ownership via Google lifts any lock
    return _session(user, "google")


# ── Profile ─────────────────────────────────────────────────
@router.get("/me")
async def me(user: dict = Depends(current_user)):
    stats = {
        "wishlist": len(user.get("wishlist", [])),
        "alerts": await alerts.count_documents({"user_id": user["_id"]}),
        "searches": await searches.count_documents({"user_id": user["_id"]}),
    }
    return {**public_user(user), "session": user["_session"], "stats": stats}


@router.patch("/me")
async def update_profile(body: ProfileIn, user: dict = Depends(current_user)):
    interests = list(dict.fromkeys(i for i in body.interests if i))
    return public_user(await _update(user, {"$set": {**body.model_dump(), "interests": interests}}))


@router.get("/me/export")
async def export_data(user: dict = Depends(current_user)):
    user_alerts = await alerts.find({"user_id": user["_id"]}).to_list()
    user_searches = await searches.find({"user_id": user["_id"]}).sort("ts", -1).to_list()
    return {
        "exported_at": _now(),
        "profile": public_user(user),
        "wishlist": user.get("wishlist", []),
        "price_alerts": [
            {"product_id": a["product_id"], "target_price": a["target_price"], "created_at": a.get("created_at")}
            for a in user_alerts
        ],
        "search_history": [{"query": s["query"], "searched_at": s["ts"]} for s in user_searches],
    }


# ── Security ────────────────────────────────────────────────
@router.post("/password/verify", dependencies=GUARDED)
async def check_current_password(body: VerifyPasswordIn, user: dict = Depends(current_user)):
    """First step of changing a password. Only guides the UI: `/password` checks it again."""
    await _require_password(user, body.current_password)
    return {"ok": True}


@router.post("/password", dependencies=GUARDED)
async def change_password(body: PasswordIn, user: dict = Depends(current_user)):
    """Change the password, set a first one (Google accounts) or reset it from a Google session.
    Signs out every other device."""
    await _confirm_identity(user, body.current_password)
    return _session(await _set_password(user, body.new_password), user["_session"])


@router.post("/password/forgot", dependencies=GUARDED)
async def forgot_password(body: ForgotPasswordIn):
    """Email a reset link. The answer is the same whether or not the account exists."""
    if user := await users.find_one({"email": body.email.lower()}):
        # After the "#", so the token never reaches a server log or a Referer header.
        link = f"{settings.frontend_url}/reset-password#{create_reset_token(user)}"
        notify("reset", user, link=link, minutes=RESET_MINUTES)
    return {"ok": True}


@router.post("/password/reset", dependencies=GUARDED)
async def reset_password(body: ResetPasswordIn):
    """Set a new password from the emailed link and sign in."""
    owner = await user_from_reset_token(body.token)
    user = await _set_password(owner, body.new_password, email_verified=True)  # the link was opened from their inbox
    await login_attempts.delete_one({"_id": user["email"]})
    return _session(user)


@router.post("/logout-all")
async def logout_everywhere(user: dict = Depends(current_user)):
    """Invalidate every existing session and return a fresh one for this device."""
    updated = await _update(user, {"$inc": {"token_version": 1}})
    notify("security", updated, event="signed_out")
    return _session(updated, user["_session"])


@router.delete("/me", dependencies=GUARDED)
async def delete_account(body: DeleteAccountIn, user: dict = Depends(current_user)):
    await _confirm_identity(user, body.password)
    await alerts.delete_many({"user_id": user["_id"]})
    await searches.delete_many({"user_id": user["_id"]})
    await login_attempts.delete_one({"_id": user["email"]})
    await users.delete_one({"_id": user["_id"]})
    notify("goodbye", user)
    return {"ok": True}
