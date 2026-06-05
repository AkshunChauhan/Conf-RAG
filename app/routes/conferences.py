"""
Conferences API routes.
"""

import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException
from app.database import get_db
from app.models import ConferenceCreate, ConferenceResponse, ConferenceListResponse
from app.rag import delete_conference_from_vectorstore

router = APIRouter(tags=["conferences"])

@router.post("/conferences", response_model=ConferenceResponse)
async def create_conference(body: ConferenceCreate):
    conf_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        conn.execute(
            "INSERT INTO conferences (id, name, created_at) VALUES (?, ?, ?)",
            (conf_id, body.name, created_at),
        )
        conn.commit()

    return ConferenceResponse(id=conf_id, name=body.name, created_at=created_at)

@router.get("/conferences", response_model=ConferenceListResponse)
async def list_conferences():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM conferences ORDER BY created_at DESC").fetchall()
    
    conferences = [
        ConferenceResponse(id=row["id"], name=row["name"], created_at=row["created_at"])
        for row in rows
    ]
    return ConferenceListResponse(conferences=conferences, total=len(conferences))

@router.delete("/conferences/{conf_id}")
async def delete_conference(conf_id: str):
    with get_db() as conn:
        row = conn.execute("SELECT id FROM conferences WHERE id = ?", (conf_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Conference not found.")
            
        # Clean up vector store
        delete_conference_from_vectorstore(conf_id)
        
        # SQLite CASCADE will handle notes and share links
        conn.execute("DELETE FROM conferences WHERE id = ?", (conf_id,))
        conn.commit()
        
    return {"message": "Conference deleted", "id": conf_id}
