"""
Share API routes — generate and validate shareable access links.
"""

import uuid
import secrets
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Request
from app.database import get_db
from app.models import (
    ShareCreate,
    ShareResponse,
    ShareListResponse,
    ShareValidateResponse,
    QueryRequest,
    QueryResponse,
)

router = APIRouter(tags=["share"])


def _make_share_response(row, base_url: str) -> ShareResponse:
    return ShareResponse(
        id=row["id"],
        conference_id=row["conference_id"],
        token=row["token"],
        name=row["name"],
        created_at=row["created_at"],
        is_active=bool(row["is_active"]),
        url=f"{base_url}/shared.html?token={row['token']}",
    )


@router.post("/share", response_model=ShareResponse)
async def create_share_link(body: ShareCreate, request: Request):
    """Generate a new shareable access link."""
    link_id = str(uuid.uuid4())
    token = secrets.token_urlsafe(16)
    created_at = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        conn.execute(
            """INSERT INTO shared_links (id, conference_id, token, name, created_at, is_active)
               VALUES (?, ?, ?, ?, ?, 1)""",
            (link_id, body.conference_id, token, body.name, created_at),
        )
        conn.commit()

    base_url = str(request.base_url).rstrip("/")

    return ShareResponse(
        id=link_id,
        conference_id=body.conference_id,
        token=token,
        name=body.name,
        created_at=created_at,
        is_active=True,
        url=f"{base_url}/shared.html?token={token}",
    )


@router.get("/share", response_model=ShareListResponse)
async def list_share_links(request: Request, conference_id: str = None):
    """List share links, optionally filtered by conference."""
    with get_db() as conn:
        if conference_id:
            rows = conn.execute("SELECT * FROM shared_links WHERE conference_id = ? ORDER BY created_at DESC", (conference_id,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM shared_links ORDER BY created_at DESC").fetchall()

    base_url = str(request.base_url).rstrip("/")
    links = [_make_share_response(row, base_url) for row in rows]

    return ShareListResponse(links=links, total=len(links))


@router.get("/share/{token}/validate", response_model=ShareValidateResponse)
async def validate_share_link(token: str):
    """Check if a share link token is valid."""
    with get_db() as conn:
        row = conn.execute(
            """SELECT s.*, c.name as conference_name 
               FROM shared_links s 
               JOIN conferences c ON s.conference_id = c.id 
               WHERE s.token = ? AND s.is_active = 1""", (token,)
        ).fetchone()

    if not row:
        raise HTTPException(status_code=404, detail="Invalid or expired share link.")

    return ShareValidateResponse(valid=True, name=row["name"], conference_id=row["conference_id"], conference_name=row["conference_name"])


@router.post("/share/{token}/query", response_model=QueryResponse)
async def shared_query(token: str, body: QueryRequest):
    """Query notes via a share link."""
    # Validate the token first
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM shared_links WHERE token = ? AND is_active = 1", (token,)
        ).fetchone()

    if not row:
        raise HTTPException(status_code=403, detail="Invalid or expired share link.")

    from app.rag import query_notes

    # Ignore body.conference_id for shared links, force the token's conference_id
    answer = query_notes(row["conference_id"], body.question)
    return QueryResponse(answer=answer, question=body.question)


@router.delete("/share/{link_id}")
async def deactivate_share_link(link_id: str):
    """Deactivate (soft-delete) a share link."""
    with get_db() as conn:
        row = conn.execute(
            "SELECT id FROM shared_links WHERE id = ?", (link_id,)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Share link not found.")

        conn.execute(
            "UPDATE shared_links SET is_active = 0 WHERE id = ?", (link_id,)
        )
        conn.commit()

    return {"message": "Share link deactivated.", "id": link_id}
