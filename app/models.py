"""
Pydantic models for API request/response validation.
"""
from pydantic import BaseModel
from typing import Optional

# ─── Conferences ────────────────────────────────────────

class ConferenceCreate(BaseModel):
    name: str

class ConferenceResponse(BaseModel):
    id: str
    name: str
    created_at: str

class ConferenceListResponse(BaseModel):
    conferences: list[ConferenceResponse]
    total: int

# ─── Notes ────────────────────────────────────────────

class NoteCreate(BaseModel):
    conference_id: str
    title: str
    content: str
    source_filename: Optional[str] = None

class NoteResponse(BaseModel):
    id: str
    conference_id: str
    title: str
    content: str
    source_filename: Optional[str]
    created_at: str
    people_mentioned: list[str]
    chunk_count: int

class NoteListResponse(BaseModel):
    notes: list[NoteResponse]
    total: int

# ─── Query ────────────────────────────────────────────

class QueryRequest(BaseModel):
    conference_id: str
    question: str

class QueryResponse(BaseModel):
    answer: str
    question: str

# ─── People ──────────────────────────────────────────

class PersonInfo(BaseModel):
    name: str
    note_titles: list[str]
    mention_count: int

class PeopleResponse(BaseModel):
    people: list[PersonInfo]
    total: int

# ─── Share ────────────────────────────────────────────

class ShareCreate(BaseModel):
    conference_id: str
    name: str

class ShareResponse(BaseModel):
    id: str
    conference_id: str
    token: str
    name: str
    created_at: str
    is_active: bool
    url: str

class ShareListResponse(BaseModel):
    links: list[ShareResponse]
    total: int

class ShareValidateResponse(BaseModel):
    valid: bool
    name: str
    conference_id: str
    conference_name: str
