# ConfRAG 🎙️🧠

**ConfRAG** is an enterprise-grade, fully local Retrieval-Augmented Generation (RAG) system built specifically for meeting and conference notes. It allows you to organize your notes by conference, automatically extracts mentioned people, and gives you an AI chat interface to query your notes without ever sending your sensitive data to the cloud.

All inference is done 100% locally using **Ollama** (Llama 3.2 for chat, Nomic Embed Text for embeddings).

## Features
- 🏢 **Multi-Tenant Architecture:** Group your notes into "Conference Containers" (e.g. AWS re:Invent, Weekly Standup). Notes, people, and queries are isolated by conference.
- 🔒 **100% Local & Private:** Powered entirely by local models via Ollama. Zero API costs, zero data sharing.
- 🗂️ **Multi-Format Uploads:** Drop `.txt`, `.md`, `.pdf`, or `.docx` files or just copy-paste text directly.
- 🤝 **Shareable Access Links:** Generate secure, read-only links for specific conferences so your friends or team can chat with the notes without needing an account.
- 👥 **People Extraction:** Automatically scans your notes to figure out who was mentioned and tracks how many times they appear.

## Technology Stack
- **Backend:** Python, FastAPI
- **Database:** SQLite (Metadata, Conferences, Share Links), ChromaDB (Vector Store)
- **Local AI Inference:** Ollama (Models: `llama3.2`, `nomic-embed-text`)
- **Frontend:** Vanilla HTML/JS/CSS with a dark, professional, enterprise-grade aesthetic.

## Prerequisites

1. **Python 3.12+**
2. **Ollama:** [Download Ollama here](https://ollama.com/)

## Installation & Setup

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd "Conf RAG"
   ```

2. **Set up the virtual environment**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Pull the Local Models**
   Ensure Ollama is running, then download the necessary models:
   ```bash
   ollama pull llama3.2
   ollama pull nomic-embed-text
   ```

5. **Run the Application**
   ```bash
   python run.py
   ```
   Head to `http://localhost:8000` in your browser.

## How to Use
1. **Create a Conference:** Click "New Conference" in the sidebar to create a container.
2. **Upload Notes:** Upload your files or paste text. The system will chunk the document and generate embeddings.
3. **Query:** Ask the AI questions about your meeting notes. It will answer using citations and exact context.
4. **Share:** Generate a link to the active conference. Send the link to a coworker so they can query the notes without altering the database.

## License
MIT License
