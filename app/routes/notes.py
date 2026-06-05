"""
Notes API routes — upload, list, delete notes.
"""

import uuid
import json
import io
from datetime import datetime, timezone
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from app.database import get_db
from app.models import NoteResponse, NoteListResponse
from app.rag import add_note_to_vectorstore, delete_note_from_vectorstore, extract_people

router = APIRouter(tags=["notes"])


def _parse_file_content(file_bytes: bytes, filename: str) -> str:
    """Extract text content from uploaded files."""
    lower = filename.lower()

    if lower.endswith(".txt") or lower.endswith(".md"):
        return file_bytes.decode("utf-8", errors="replace")

    elif lower.endswith(".pdf"):
        from PyPDF2 import PdfReader
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n\n".join(pages)

    elif lower.endswith(".docx"):
        from docx import Document
        doc = Document(io.BytesIO(file_bytes))
        return "\n\n".join([p.text for p in doc.paragraphs if p.text.strip()])

    else:
        # Try to decode as plain text
        return file_bytes.decode("utf-8", errors="replace")


@router.post("/notes", response_model=NoteResponse)
async def create_note(
    conference_id: str = Form(...),
    title: str = Form(...),
    content: str = Form(default=""),
    file: UploadFile | None = File(default=None),
):
    """Upload a new note — either pasted text or a file."""
    source_filename = None
    note_content = content

    # If a file was uploaded, extract its text
    if file and file.filename:
        file_bytes = await file.read()
        note_content = _parse_file_content(file_bytes, file.filename)
        source_filename = file.filename

    if not note_content.strip():
        raise HTTPException(status_code=400, detail="Note content cannot be empty.")

    note_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    # Extract people mentioned using LLM
    people = extract_people(note_content)

    # Add to vector store
    chunk_count = add_note_to_vectorstore(note_id, conference_id, title, note_content)

    # Save metadata to SQLite
    with get_db() as conn:
        conn.execute(
            """INSERT INTO notes (id, conference_id, title, content, source_filename, created_at, people_mentioned, chunk_count)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (note_id, conference_id, title, note_content, source_filename, created_at, json.dumps(people), chunk_count),
        )
        conn.commit()

    return NoteResponse(
        id=note_id,
        conference_id=conference_id,
        title=title,
        content=note_content,
        source_filename=source_filename,
        created_at=created_at,
        people_mentioned=people,
        chunk_count=chunk_count,
    )


@router.get("/notes", response_model=NoteListResponse)
async def list_notes(conference_id: str = None):
    """List all uploaded notes. Optionally filter by conference_id."""
    with get_db() as conn:
        if conference_id:
            rows = conn.execute("SELECT * FROM notes WHERE conference_id = ? ORDER BY created_at DESC", (conference_id,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM notes ORDER BY created_at DESC").fetchall()

    notes = []
    for row in rows:
        notes.append(NoteResponse(
            id=row["id"],
            conference_id=row["conference_id"],
            title=row["title"],
            content=row["content"],
            source_filename=row["source_filename"],
            created_at=row["created_at"],
            people_mentioned=json.loads(row["people_mentioned"]),
            chunk_count=row["chunk_count"],
        ))

    return NoteListResponse(notes=notes, total=len(notes))


@router.delete("/notes/{note_id}")
async def delete_note(note_id: str):
    """Delete a note and its vector store chunks."""
    with get_db() as conn:
        row = conn.execute("SELECT id FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Note not found.")

        # Remove from vector store
        delete_note_from_vectorstore(note_id)

        # Remove from database
        conn.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        conn.commit()

    return {"message": "Note deleted successfully.", "id": note_id}
