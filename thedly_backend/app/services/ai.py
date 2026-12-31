"""Gemini (primary) + Groq (fallback) text generation, Groq speech-to-text and Gemini embeddings.

Both are called over plain HTTP: their SDKs take seconds to load on a small server that sleeps when idle.
"""

import hashlib
import json
import logging
import math
from collections.abc import AsyncIterator, Callable
from datetime import datetime, timedelta, timezone
from typing import NamedTuple

import httpx
from pydantic import BaseModel

from app.config import settings
from app.db import embed_cache
from app.http import http

log = logging.getLogger("uvicorn.error")

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models"
GEMINI_HEADERS = {"x-goog-api-key": settings.gemini_api_key}
GROQ_URL = "https://api.groq.com/openai/v1"
GROQ_HEADERS = {"Authorization": f"Bearer {settings.groq_api_key}"}

TEMPERATURE = 0.2  # low, so a small model stays in one language
MAX_REPLY_TOKENS = 3000
EMBED_CACHE_LIFE = timedelta(days=90)
# Spelling hints for speech recognition
SPEECH_HINTS = ("Shopping question in English or Tamil: iPhone, Samsung Galaxy, OnePlus, Pixel, MacBook, ThinkPad, boAt, "
                "Sony, ANC earbuds, smartwatch, 8 GB RAM, under ₹50,000, Amazon, Flipkart, Myntra. எனக்கு நல்ல வாட்ச் வேணும்.")
NO_SPEECH = 0.6  # Whisper's own estimate that a part of the recording holds no speech
SILENCE_PHRASES = {"", "you", "bye", "thank you", "thanks for watching", "thank you for watching"}  # Whisper's guesses for silence


class AIUnavailable(Exception):
    """Raised when every AI provider fails (rate limit, outage)."""


# ── Text ────────────────────────────────────────────────────
class Provider(NamedTuple):
    """`request` builds the HTTP call (streamed text, or one JSON answer); `read` takes the text out of a response;
    `ended` spots the last part of a stream."""
    name: str
    request: Callable[[str, list[dict], bool], dict]
    read: Callable[[dict], str]
    ended: Callable[[dict], bool]


def _gemini_request(system: str, messages: list[dict], stream: bool) -> dict:
    return {
        "url": f"{GEMINI_URL}/{settings.gemini_model}:" + ("streamGenerateContent?alt=sse" if stream else "generateContent"),
        "headers": GEMINI_HEADERS,
        "json": {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [
                {"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]}
                for m in messages
            ],
            "generationConfig": {
                "temperature": TEMPERATURE,
                # A moment of thought gives clearly better Tamil and Tanglish.
                **({"maxOutputTokens": MAX_REPLY_TOKENS, "thinkingConfig": {"thinkingLevel": "low"}} if stream else {"responseMimeType": "application/json"}),
            },
        },
    }


def _gemini_read(data: dict) -> str:
    return "".join(
        part.get("text", "")
        for candidate in data.get("candidates", [])
        for part in candidate.get("content", {}).get("parts", [])
    )


def _gemini_ended(data: dict) -> bool:
    return any(c.get("finishReason") for c in data.get("candidates", []))


def _groq_request(system: str, messages: list[dict], stream: bool) -> dict:
    return {
        "url": f"{GROQ_URL}/chat/completions",
        "headers": GROQ_HEADERS,
        "json": {
            "model": settings.groq_model,
            "messages": [{"role": "system", "content": system}, *messages],
            "temperature": TEMPERATURE,
            **({"stream": True, "max_completion_tokens": MAX_REPLY_TOKENS} if stream
               else {"response_format": {"type": "json_object"}}),
        },
    }


def _groq_read(data: dict) -> str:
    return "".join((c.get("delta") or c.get("message") or {}).get("content") or "" for c in data.get("choices", []))


def _groq_ended(data: dict) -> bool:
    return any(c.get("finish_reason") for c in data.get("choices", []))


PROVIDERS = [Provider("Gemini", _gemini_request, _gemini_read, _gemini_ended)]
if settings.groq_api_key:
    PROVIDERS.append(Provider("Groq", _groq_request, _groq_read, _groq_ended))


async def stream_text(system: str, messages: list[dict]) -> AsyncIterator[str | None]:
    """Yield the reply as it is written: Gemini first, Groq if Gemini fails. None means that the text so far was cut
    off and must be thrown away: two models' halves don't fit together, so the next one starts over."""
    for provider in PROVIDERS:
        started = ended = False
        try:
            async with http.stream("POST", **provider.request(system, messages, True)) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line.startswith("data: {"):
                        continue
                    data = json.loads(line[6:])
                    ended = ended or provider.ended(data)
                    if text := provider.read(data):
                        started = True
                        yield text
            if started and not ended:
                raise httpx.RemoteProtocolError("The answer was cut off")
            if started:
                return
            log.warning("%s gave an empty answer", provider.name)
        except (httpx.HTTPError, ValueError) as exc:
            log.warning("%s failed: %r", provider.name, exc)
            if started:
                yield None
    raise AIUnavailable


async def generate[Answer: BaseModel](system: str, prompt: str, shape: type[Answer]) -> Answer:
    """One answer in the given shape. A provider that fails or breaks the shape is replaced by the next."""
    for provider in PROVIDERS:
        try:
            response = await http.post(**provider.request(system, [{"role": "user", "content": prompt}], False))
            response.raise_for_status()
            text = provider.read(response.json()).strip()
            return shape.model_validate_json(text.removeprefix("```json").removesuffix("```"))
        except (httpx.HTTPError, ValueError) as exc:
            log.warning("%s failed: %r", provider.name, exc)
    raise AIUnavailable


# ── Speech ──────────────────────────────────────────────────
async def transcribe(audio: bytes, extension: str) -> str:
    """Speech to text in whichever language is spoken. Empty when there is no speech; ValueError for unreadable audio."""
    if not settings.groq_api_key:
        raise AIUnavailable
    for model in settings.groq_speech_models:
        try:
            response = await http.post(
                f"{GROQ_URL}/audio/transcriptions", headers=GROQ_HEADERS, files={"file": (f"voice.{extension}", audio)},
                data={"model": model, "prompt": SPEECH_HINTS, "temperature": "0", "response_format": "verbose_json"},
            )
            if response.status_code == 400:
                raise ValueError("Unreadable audio")
            response.raise_for_status()
        except httpx.HTTPError as exc:
            log.warning("%s failed: %r", model, exc)
            continue
        spoken = (part["text"] for part in response.json()["segments"] if part["no_speech_prob"] < NO_SPEECH)
        text = " ".join(" ".join(spoken).split())
        silent = text.lower().strip(" .!") in SILENCE_PHRASES or not any(c.isalnum() for c in text)
        return "" if silent else text
    raise AIUnavailable


# ── Embeddings ──────────────────────────────────────────────
def normalize(vector: list[float]) -> list[float]:
    """Scaled to length 1, so a dot product is the cosine similarity."""
    norm = math.sqrt(sum(v * v for v in vector)) or 1.0
    return [v / norm for v in vector]


async def embed(texts: list[str], task: str = "RETRIEVAL_DOCUMENT") -> list[list[float]]:
    model = f"models/{settings.gemini_embed_model}"
    response = await http.post(
        f"{GEMINI_URL}/{settings.gemini_embed_model}:batchEmbedContents", headers=GEMINI_HEADERS,
        json={"requests": [
            {"model": model, "content": {"parts": [{"text": text}]}, "taskType": task,
             "outputDimensionality": settings.embed_dim}
            for text in texts
        ]},
    )
    response.raise_for_status()
    return [normalize(e["values"]) for e in response.json()["embeddings"]]


def query_key(text: str) -> str:
    """Key of a query in the embedding cache: a hash, so nobody's question is stored as text."""
    return hashlib.sha256(" ".join(text.lower().split()).encode()).hexdigest()


async def embed_query(text: str) -> list[float] | None:
    """Embed a search query, cached in MongoDB to save free-tier quota. None when Gemini can't be reached."""
    key = query_key(text)
    if cached := await embed_cache.find_one({"_id": key}):
        return cached["v"]
    try:
        [vector] = await embed([text.strip().lower()], task="RETRIEVAL_QUERY")
    except (httpx.HTTPError, ValueError) as exc:
        log.warning("Embedding failed: %r", exc)
        return None
    await embed_cache.update_one(
        {"_id": key}, {"$set": {"v": vector, "expires_at": datetime.now(timezone.utc) + EMBED_CACHE_LIFE}}, upsert=True,
    )
    return vector
