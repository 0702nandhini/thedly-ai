from pathlib import Path
from typing import Annotated

from pydantic import AfterValidator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parent.parent / ".env", extra="ignore"
    )

    mongodb_uri: str
    mongodb_db_name: str = "thedly"

    gemini_api_key: str
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_embed_model: str = "gemini-embedding-001"
    embed_dim: int = 768

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_speech_models: tuple[str, ...] = ("whisper-large-v3", "whisper-large-v3-turbo")  # the first is far better at Tamil

    jwt_secret_key: str
    jwt_expire_days: int = 7
    firebase_project_id: str = ""

    # The website: allowed to call this API, and where the links in emails point
    frontend_url: Annotated[str, AfterValidator(lambda url: url.strip().rstrip("/"))] = "http://localhost:5173"
    cors_origins: str = ""  # other websites allowed to call this API (comma separated)

    brevo_api_key: str = ""
    brevo_sender_email: str = ""

    @property
    def cors_list(self) -> list[str]:
        return [self.frontend_url, *(o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip())]


settings = Settings()
