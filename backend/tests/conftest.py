"""Test fixtures.

Everything here runs without network access, ffmpeg, or API keys: the media
backend is faked and the transcription provider is the stub. That is deliberate —
a test suite that needs credentials is a test suite nobody runs.
"""

from __future__ import annotations

import os
import shutil
import tempfile
from collections.abc import AsyncIterator
from pathlib import Path

import pytest

# Configure before anything imports settings.
_TMP = Path(tempfile.mkdtemp(prefix="research-hub-tests-"))
os.environ.update(
    {
        "DATABASE_URL": f"sqlite+aiosqlite:///{_TMP / 'test.db'}",
        "TRANSCRIPTION_PROVIDER": "stub",
        "WORKER_ENABLED": "false",
        "WORK_DIR": str(_TMP / "work"),
        "API_KEYS": "",
        "MAX_URLS_PER_REQUEST": "10",
    }
)

from httpx import ASGITransport, AsyncClient  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db import session as db_session  # noqa: E402
from app.db.models import Base  # noqa: E402
from app.services import media as media_module  # noqa: E402
from app.services import search as search_module  # noqa: E402
from app.services.transcription import reset_provider_cache  # noqa: E402


class FakeMediaBackend:
    """Writes plausible files instead of touching the network or ffmpeg."""

    def __init__(self) -> None:
        self.audio_size = 1024
        self.downloaded: list[str] = []

    async def download_video(self, url, destination, on_progress=None):  # noqa: ANN001
        self.downloaded.append(url)
        destination.mkdir(parents=True, exist_ok=True)
        path = destination / "source.mp4"
        path.write_bytes(b"\x00" * 2048)
        if on_progress:
            await on_progress(1.0)
        return path

    async def extract_audio(self, video_path, destination):  # noqa: ANN001
        destination.mkdir(parents=True, exist_ok=True)
        path = destination / "audio.wav"
        path.write_bytes(b"\x00" * self.audio_size)
        return path

    async def split_audio(self, audio_path, chunk_seconds):  # noqa: ANN001
        chunk_dir = audio_path.parent / "chunks"
        chunk_dir.mkdir(parents=True, exist_ok=True)
        chunks = []
        for index in range(2):
            path = chunk_dir / f"chunk_{index:04d}.wav"
            path.write_bytes(b"\x00" * 512)
            chunks.append((path, float(index * chunk_seconds)))
        return chunks


@pytest.fixture(scope="session", autouse=True)
def _cleanup_tmp() -> AsyncIterator[None]:
    yield
    shutil.rmtree(_TMP, ignore_errors=True)


@pytest.fixture
def settings():
    get_settings.cache_clear()
    reset_provider_cache()
    return get_settings()


@pytest.fixture
async def database(settings) -> AsyncIterator[None]:
    """A fresh schema per test."""
    await db_session.dispose_db()
    search_module.reset_search_backend()

    engine = db_session.get_engine(settings)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.exec_driver_sql("DROP TABLE IF EXISTS transcript_fts")
    await db_session.init_db(settings)

    yield

    await db_session.dispose_db()


@pytest.fixture
async def session(database) -> AsyncIterator:
    async with db_session.get_session_factory()() as db:
        yield db


@pytest.fixture
def fake_media() -> AsyncIterator[FakeMediaBackend]:
    backend = FakeMediaBackend()
    media_module.set_media_backend(backend)
    yield backend
    media_module.set_media_backend(None)


@pytest.fixture
async def client(database, fake_media) -> AsyncIterator[AsyncClient]:
    """An HTTP client bound to the app, with lifespan bypassed.

    The `database` fixture already built the schema; running lifespan again would
    also start workers, which these tests drive explicitly instead.
    """
    from app.main import create_app

    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as http:
        yield http
