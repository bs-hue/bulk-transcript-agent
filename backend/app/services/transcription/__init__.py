"""Transcription provider registry."""

from __future__ import annotations

from collections.abc import Callable

from app.config import Settings, get_settings
from app.core.errors import ConfigurationError
from app.services.transcription.base import (
    TranscriptionProvider,
    TranscriptionResult,
    TranscriptSegmentData,
    merge_results,
)
from app.services.transcription.faster_whisper import FasterWhisperProvider
from app.services.transcription.stub import StubProvider

# Every provider here is free and runs locally. Adding a paid one would mean
# adding a file — see docs/TECH-STACK.md for why Version 1 does not.
_FACTORIES: dict[str, Callable[[Settings], TranscriptionProvider]] = {
    FasterWhisperProvider.name: FasterWhisperProvider,
    StubProvider.name: lambda _settings: StubProvider(),
}

_cache: dict[str, TranscriptionProvider] = {}


def available_providers() -> list[str]:
    return sorted(_FACTORIES)


def get_transcription_provider(settings: Settings | None = None) -> TranscriptionProvider:
    """The configured provider, instantiated once per process."""
    settings = settings or get_settings()
    name = settings.transcription_provider.strip().lower()

    factory = _FACTORIES.get(name)
    if factory is None:
        raise ConfigurationError(
            f"Unknown TRANSCRIPTION_PROVIDER {name!r}. "
            f"Available: {', '.join(available_providers())}."
        )

    if name not in _cache:
        _cache[name] = factory(settings)
    return _cache[name]


def reset_provider_cache() -> None:
    """Drop cached instances. Used by tests that change configuration."""
    _cache.clear()


__all__ = [
    "TranscriptSegmentData",
    "TranscriptionProvider",
    "TranscriptionResult",
    "available_providers",
    "get_transcription_provider",
    "merge_results",
    "reset_provider_cache",
]
