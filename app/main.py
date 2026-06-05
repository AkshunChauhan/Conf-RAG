"""
ConfRAG — Conference & Meeting Notes RAG System
Main FastAPI application entry point.
"""

import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

from app.database import init_db
from app.routes import notes, query, share, conferences

app = FastAPI(
    title="ConfRAG",
    description="Conference & Meeting Notes RAG System",
    version="1.0.0",
)

# CORS — allow all origins for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    """Initialize database on application startup."""
    init_db()


# Register API routes
app.include_router(conferences.router, prefix="/api")
app.include_router(notes.router, prefix="/api")
app.include_router(query.router, prefix="/api")
app.include_router(share.router, prefix="/api")

# Serve frontend static files
frontend_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")
app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
