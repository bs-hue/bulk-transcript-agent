"""Local transcription via faster-whisper — the Version 1 default.

Free, open source (MIT), and entirely local: no API key, no per-minute cost, and
no client research leaving the building. No size cap either, since it streams
from disk rather than uploading.

The trade-off is hardware: transcription speed depends on the machine, and the
model is downloaded once on first use (~150 MB for ``base``).
"""

from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

import anyio

from app.config import Settings, get_settings
from app.core.errors import ConfigurationError, TranscriptionError
from app.services.transcription.base import (
    TranscriptionProvider,
    TranscriptionResult,
    TranscriptSegmentData,
)

logger = logging.getLogger(__name__)


@lru_cache(maxsize=2)
def _load_model(model_size: str, device: str, compute_type: str) -> Any:
    """Load and cache the model.

    Model load is seconds-to-minutes and hundreds of MB of RAM; doing it per job
    would dominate runtime, so it is cached for the process lifetime.
    """
    from faster_whisper import WhisperModel

    logger.info("Loading faster-whisper model %s on %s", model_size, device)
    return WhisperModel(model_size, device=device, compute_type=compute_type)


class FasterWhisperProvider(TranscriptionProvider):
    name = "faster_whisper"
    max_audio_bytes = None  # reads from disk; no upload limit to respect

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    @property
    def model_name(self) -> str | None:
        return self.settings.faster_whisper_model

    def validate_configuration(self) -> None:
        try:
            import faster_whisper  # noqa: F401
        except ImportError as exc:
            raise ConfigurationError(
                "faster-whisper is not installed. Run: pip install faster-whisper"
            ) from exc

    def _transcribe_sync(self, audio_path: Path, language: str | None) -> TranscriptionResult:
        model = _load_model(
            self.settings.faster_whisper_model,
            self.settings.faster_whisper_device,
            self.settings.faster_whisper_compute_type,
        )
        segment_iter, info = model.transcribe(
            str(audio_path),
            language=language,
            # VAD trims silence, which measurably improves accuracy on Reels
            # where the first second is often a musical sting.
            vad_filter=True,
            beam_size=5,
        )

        segments: list[TranscriptSegmentData] = []
        for raw in segment_iter:
            text = (raw.text or "").strip()
            if not text:
                continue
            segments.append(
                TranscriptSegmentData(
                    index=len(segments),
                    start=float(raw.start),
                    end=float(raw.end),
                    text=text,
                )
            )

        return TranscriptionResult(
            text=" ".join(segment.text for segment in segments).strip(),
            segments=segments,
            language=getattr(info, "language", None) or language,
            provider=self.name,
            model=self.settings.faster_whisper_model,
            duration_seconds=getattr(info, "duration", None),
        )

    async def transcribe(
        self, audio_path: Path, *, language: str | None = None
    ) -> TranscriptionResult:
        self.validate_configuration()
        try:
            return await anyio.to_thread.run_sync(self._transcribe_sync, audio_path, language)
        except ConfigurationError:
            raise
        except Exception as exc:
            raise TranscriptionError(f"Local transcription failed: {exc}") from exc
