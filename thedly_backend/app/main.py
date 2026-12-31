import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.config import settings
from app.db import client, init_indexes
from app.http import http
from app.routers import ai, auth, me, products
from app.services.ai import AIUnavailable
from app.services.mailer import drain

log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_indexes()
    yield
    await drain()
    await http.aclose()
    await client.close()


app = FastAPI(title="THEDLY API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=86400,  # browsers ask for permission once a day, not before every request
)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError):
    """One readable sentence (e.g. "Password: must include at least one letter and one number")."""
    error = exc.errors()[0]
    field = str(error["loc"][-1]).replace("_", " ").capitalize() if error.get("loc") else "Request"
    message = error["msg"].removeprefix("Value error, ")
    return JSONResponse(status_code=422, content={"detail": f"{field}: {message[:1].lower()}{message[1:]}"})


@app.exception_handler(AIUnavailable)
async def ai_unavailable(_: Request, __: AIUnavailable):
    return JSONResponse(status_code=503, content={"detail": "THEDLY AI is busy right now. Please try again in a moment."})


@app.exception_handler(PyMongoError)
async def database_unavailable(_: Request, exc: PyMongoError):
    log.error("Database error: %r", exc)
    return JSONResponse(status_code=503, content={"detail": "Something went wrong on our side. Please try again in a moment."})


@app.api_route("/", methods=["GET", "HEAD"], tags=["health"])
async def health():
    return {"status": "ok", "service": "THEDLY API"}


for module in (auth, products, me, ai):
    app.include_router(module.router)
