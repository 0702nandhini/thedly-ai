"""Transactional email through Brevo.

Each email is one template in `app/emails`, which holds its subject, preview text and content;
`base.html` is the shared layout. Use `send` when the caller needs to know the outcome and
`notify` to send in the background, where a mail problem must never break the request.
"""

import asyncio
import logging
import re
from datetime import date, datetime, timedelta, timezone
from html import unescape
from pathlib import Path

import httpx
from fastapi import HTTPException
from jinja2 import Environment, FileSystemLoader, StrictUndefined

from app.config import settings
from app.http import http
from app.services.catalog import PLATFORM_NAMES
from app.services.limits import give_back, take

log = logging.getLogger("uvicorn.error")

API_URL = "https://api.brevo.com/v3/smtp/email"
BANNER_URL = "https://res.cloudinary.com/s6dyu9in/image/upload/v1/thedly/email"
IST = timezone(timedelta(hours=5, minutes=30))

# Most emails one address can get per template and event: (count, window). Protects inboxes and Brevo's daily quota.
DEFAULT_LIMIT = (5, timedelta(days=1))
LIMITS = {"reset": (3, timedelta(hours=1)), "wishlist": (3, timedelta(hours=1)), "welcome": (1, timedelta(days=1))}

_tasks: set[asyncio.Task] = set()


# ── Rendering ───────────────────────────────────────────────
def _inr(amount: int) -> str:
    """₹1,59,900 (Indian digit grouping)."""
    head, tail = str(amount)[:-3], str(amount)[-3:]
    groups = re.sub(r"(?<=\d)(?=(\d\d)+$)", ",", head)
    return f"₹{groups},{tail}" if head else f"₹{tail}"


def _day(value: date | str) -> str:
    """23 Dec 2026, from a date or an ISO string."""
    day = date.fromisoformat(value) if isinstance(value, str) else value
    return f"{day.day} {day:%b %Y}"


def _photo(url: str, size: int) -> str:
    """Square JPG on white: Outlook can't show the catalog's WebP files."""
    return url.replace("/upload/", f"/upload/f_jpg,q_auto,b_white,c_pad,w_{size},h_{size}/")


def _first_name(name: str) -> str:
    """Names are user input, so one that looks like a link is not repeated in an email."""
    first = name.split()[0]
    return "there" if re.search(r"[/:@]|\.\w{2,}", first) else first


_env = Environment(
    loader=FileSystemLoader(Path(__file__).resolve().parent.parent / "emails"),
    autoescape=True, trim_blocks=True, lstrip_blocks=True, undefined=StrictUndefined,
)
_env.filters.update(inr=_inr, day=_day, photo=_photo)
_env.globals.update(site=settings.frontend_url, banner_url=BANNER_URL, stores=PLATFORM_NAMES)


def _plain_text(html: str) -> str:
    """Text version for clients that don't show HTML (it also helps to stay out of spam)."""
    body = re.sub(r"(?s)^.*?<!--content-->|<!--.*?-->", "", html)
    body = re.sub(r'(?s)<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', r"\2 (\1)", body)
    lines = (" ".join(line.split()) for line in unescape(re.sub(r"<[^>]+>", " ", body)).splitlines())
    return "\n".join(line for line in lines if line)


def render(template: str, user: dict, **data) -> dict:
    """Brevo's subject, HTML and text fields for one email."""
    html = _env.get_template(f"{template}.html").render(
        template=template, name=_first_name(user["name"]), email=user["email"], now=datetime.now(IST), **data,
    ).strip()
    title = re.search(r"(?s)<title>(.*?)</title>", html).group(1)
    return {"subject": " ".join(unescape(title).split()), "htmlContent": html, "textContent": _plain_text(html)}


# ── Sending ─────────────────────────────────────────────────
async def _deliver(to: str, message: dict) -> None:
    if not (settings.brevo_api_key and settings.brevo_sender_email):
        raise httpx.HTTPError("BREVO_API_KEY or BREVO_SENDER_EMAIL is not set")
    response = await http.post(API_URL, headers={"api-key": settings.brevo_api_key}, json={
        "sender": {"name": "thedly", "email": settings.brevo_sender_email}, "to": [{"email": to}], **message,
    })
    if response.is_error:
        raise httpx.HTTPError(f"Brevo answered {response.status_code}: {response.text[:300]}")


async def send(template: str, user: dict, *, event: str = "", **data) -> None:
    """Send one email. Raises HTTPException 429 over the limit, or 503 if it can't be delivered."""
    message = render(template, user, event=event, **data)
    key = f"{template}:{event}:{user['email']}"
    if not await take(key, *LIMITS.get(template, DEFAULT_LIMIT)):
        raise HTTPException(429, "We’ve already sent you this email a few times. Please try again later.")
    try:
        await _deliver(user["email"], message)
    except httpx.HTTPError as exc:
        await give_back(key)  # a failed send doesn't use up the limit
        log.error("Email '%s' was not sent: %s", template, exc)
        raise HTTPException(503, "We couldn’t send the email right now. Please try again in a moment.") from exc


async def _send_quietly(template: str, user: dict, data: dict) -> None:
    try:
        await send(template, user, **data)
    except HTTPException:
        pass  # over the limit, or already logged by `send`
    except Exception:
        log.exception("Email '%s' failed", template)


def notify(template: str, user: dict, **data) -> None:
    """Send in the background. A task rather than BackgroundTasks, which are dropped when a route raises."""
    task = asyncio.create_task(_send_quietly(template, user, data))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


async def drain() -> None:
    """Let emails that are still sending finish before shutdown."""
    await asyncio.gather(*_tasks)
