"""
Query API routes — ask questions against the notes using RAG.
"""

import json
from fastapi import APIRouter
from app.database import get_db
from app.models import QueryRequest, QueryResponse, PeopleResponse, PersonInfo

router = APIRouter(tags=["query"])


@router.post("/query", response_model=QueryResponse)
async def query(request: QueryRequest):
    """Ask a question and get an AI-generated answer from the notes."""
    from app.rag import query_notes

    answer = query_notes(request.conference_id, request.question)
    return QueryResponse(answer=answer, question=request.question)


@router.get("/people", response_model=PeopleResponse)
async def get_people(conference_id: str = None):
    """Get people mentioned. Filterable by conference."""
    with get_db() as conn:
        if conference_id:
            rows = conn.execute("SELECT title, people_mentioned FROM notes WHERE conference_id = ?", (conference_id,)).fetchall()
        else:
            rows = conn.execute("SELECT title, people_mentioned FROM notes").fetchall()

    # Aggregate people across notes
    people_map: dict[str, dict] = {}

    for row in rows:
        note_title = row["title"]
        people = json.loads(row["people_mentioned"])
        for person in people:
            name = person.strip()
            if not name:
                continue
            # Normalize to title case for deduplication
            key = name.lower()
            if key not in people_map:
                people_map[key] = {"name": name, "note_titles": set(), "count": 0}
            people_map[key]["note_titles"].add(note_title)
            people_map[key]["count"] += 1

    people = [
        PersonInfo(
            name=info["name"],
            note_titles=sorted(info["note_titles"]),
            mention_count=info["count"],
        )
        for info in sorted(people_map.values(), key=lambda x: x["count"], reverse=True)
    ]

    return PeopleResponse(people=people, total=len(people))
