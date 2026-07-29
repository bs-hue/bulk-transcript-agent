"""OpenAI audio transcription (Whisper API).

Default provider: highest accuracy for the least operational effort. Audio above
the API's size cap is split by the pipeline and stitched back together, so a
two-hour podcast transcribes the same way a 30-second Reel does.
"""

from __future__ import annotations

import logging
from pathlib import Path

import httpx

from app.config import Settings, get_settings
from app.core.errors import ConfigurationError, TranscriptionError
from app.services.transcription.base import (
    TranscriptionProvider,
    TranscriptionResult,
    TranscriptSegmentData,
)

logger = logging.getLogger(__name__)

_API_URL = "https://api.openai.com/v1/audio/transcriptions"
# The API rejects uploads over 25 MB. Stay under it with room for multipart
# overhead rather than discovering the boundary in production.
_MAX_AUDIO_BYTES = 24 * 1024 * 1024
_TIMEOUT = httpx.Timeout(connect=15.0, read=600.0, write=600.0, pool=15.0)


class OpenAIWhisperProvider(TranscriptionProvider):
    name = "openai"
    max_audio_bytes = _MAX_AUDIO_BYTES

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    @property
    def model_name(self) -> str | None:
        return self.settings.openai_transcription_model

    def validate_configuration(self) -> None:
        if not self.settings.openai_api_key:
            raise ConfigurationError(
                "TRANSCRIPTION_PROVIDER=openai requires OPENAI_API_KEY to be set."
            )

    async def transcribe(
        self, audio_path: Path, *, language: str | None = None
    ) -> TranscriptionResult:
        self.validate_configuration()

        data = {
            "model": self.settings.openai_transcription_model,
            # verbose_json is what gives us per-segment timestamps, and therefore
            # real SRT/VTT export rather than a guess.
            "response_format": "verbose_json",
            "timestamp_granularities[]": "segment",
        }
        if language:
            data["language"] = language

        try:
            with audio_path.open("rb") as handle:
                files = {"file": (audio_path.name, handle, "audio/wav")}
                async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                    response = await client.post(
                        _API_URL,
                        headers={"Authorization": f"Bearer {self.settings.openai_api_key}"},
                        data=data,
                        files=files,
                    )
        except httpx.HTTPError as exc:
            raise TranscriptionError(f"Could not reach the transcription API: {exc}") from exc

        if response.status_code != 200:
            raise self._error_for(response)

        payload = response.json()
        segments = [
            TranscriptSegmentData(
                index=index,
                start=float(segment.get("start", 0.0)),
                end=float(segment.get("end", 0.0)),
                text=(segment.get("text") or "").strip(),
            )
            for index, segment in enumerate(payload.get("segments") or [])
        ]

        return TranscriptionResult(
            text=(payload.get("text") or "").strip(),
            segments=[s for s in segments if s.text],
            language=payload.get("language") or language,
            provider=self.name,
            model=self.settings.openai_transcription_model,
            duration_seconds=payload.get("duration"),
        )

    def _error_for(self, response: httpx.Response) -> TranscriptionError:
        try:
            message = response.json().get("error", {}).get("message") or response.text
        except ValueError:
            message = response.text

        error = TranscriptionError(
            f"Transcription API returned {response.status_code}: {message}",
            details={"status_code": response.status_code},
        )
        # 4xx other than rate-limiting means the request itself is wrong; a
        # retry would send the identical request and fail identically.
        if 400 <= response.status_code < 500 and response.status_code != 429:
            error.retryable = False
        return error
