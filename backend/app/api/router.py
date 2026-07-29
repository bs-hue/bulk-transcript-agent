"""Top-level API router.

Auth is applied here, once, rather than per-route — so a new router cannot
accidentally ship unauthenticated.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import require_api_key
from app.api.routes import exports, jobs, meta, search, transcripts, videos

api_router = APIRouter(prefix="/api", dependencies=[Depends(require_api_key)])

api_router.include_router(meta.router)
api_router.include_router(videos.router)
api_router.include_router(jobs.router)
api_router.include_router(transcripts.router)
api_router.include_router(search.router)
api_router.include_router(exports.router)
