"""Application settings.

Every knob is environment-driven so the same image runs in dev and production
with nothing but the environment changed.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# Repo root: backend/app/config.py -> backend/app -> backend -> repo root
_REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(_REPO_ROOT / ".env", _REPO_ROOT / "backend" / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- Core ---
    environment: str = "development"
    log_level: str = "INFO"
    app_name: str = "Content Research Hub"

    # --- Database ---
    database_url: str = "sqlite+aiosqlite:///./data/app.db"

    # --- API ---
    # NoDecode stops pydantic-settings treating these as JSON in the environment,
    # so operators can write the obvious `API_KEYS=a,b` instead of a JSON array.
    api_keys: Annotated[list[str], NoDecode] = Field(default_factory=list)
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )

    # --- Transcription ---
    transcription_provider: str = "openai"
    transcription_language: str | None = None
    openai_api_key: str | None = None
    openai_transcription_model: str = "whisper-1"
    faster_whisper_model: str = "base"
    faster_whisper_device: str = "auto"
    faster_whisper_compute_type: str = "default"

    # --- Limits ---
    max_video_duration_seconds: int = 7200
    max_video_filesize_bytes: int = 2 * 1024 * 1024 * 1024
    max_urls_per_request: int = 50

    # --- Media ---
    work_dir: Path = Path("./data/work")
    ffmpeg_binary: str = "ffmpeg"
    ffprobe_binary: str = "ffprobe"
    keep_media: bool = False
    cookies_file: Path | None = None

    # --- Worker ---
    worker_enabled: bool = True
    worker_concurrency: int = 2
    worker_poll_interval_seconds: float = 2.0
    job_max_attempts: int = 3

    @field_validator("api_keys", "cors_origins", mode="before")
    @classmethod
    def _split_csv(cls, value: object) -> object:
        """Accept both a comma-separated string and a real list."""
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @field_validator("cookies_file", mode="before")
    @classmethod
    def _empty_path_is_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("transcription_language", mode="before")
    @classmethod
    def _empty_str_is_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def auth_enabled(self) -> bool:
        return bool(self.api_keys)

    def resolved_work_dir(self) -> Path:
        """Absolute work directory, created on demand."""
        path = self.work_dir
        if not path.is_absolute():
            path = (_REPO_ROOT / path).resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
