"""Shared API dependencies."""

from __future__ import annotations

import secrets
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.core.errors import AuthError
from app.db.session import get_session_factory


async def get_db() -> AsyncIterator[AsyncSession]:
    """Request-scoped session.

    Read paths commit nothing; write paths commit explicitly. Rolling back here
    means a handler that raises never leaves a half-applied transaction behind.
    """
    factory = get_session_factory()
    async with factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


async def require_api_key(
    x_api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
    settings: Annotated[Settings, Depends(get_settings)] = None,  # type: ignore[assignment]
) -> None:
    """Shared-key auth, active only when ``API_KEYS`` is configured.

    The tool is internal-network-only by default; this is the hook for the day
    it is exposed. Comparison is constant-time so a key cannot be recovered by
    timing the response.
    """
    settings = settings or get_settings()
    if not settings.auth_enabled:
        return
    if not x_api_key:
        raise AuthError("Missing X-API-Key header.")
    if not any(secrets.compare_digest(x_api_key, known) for known in settings.api_keys):
        raise AuthError("Invalid API key.")


DbSession = Annotated[AsyncSession, Depends(get_db)]
AppSettings = Annotated[Settings, Depends(get_settings)]
