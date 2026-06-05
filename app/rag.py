"""
RAG Engine for ConfRAG. Uses Ollama for fully local inference.
"""
import os, json, ollama, chromadb
from langchain_text_splitters import RecursiveCharacterTextSplitter
from dotenv import load_dotenv

load_dotenv()

CHROMA_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "chroma_db")
COLLECTION_NAME = "conference_notes"
LLM_MODEL = os.getenv("LLM_MODEL", "llama3.2")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "nomic-embed-text")

os.makedirs(CHROMA_PATH, exist_ok=True)
chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)
text_splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=200, separators=["\n\n", "\n", ". ", " ", ""])

def get_collection():
    return chroma_client.get_or_create_collection(name=COLLECTION_NAME, metadata={"hnsw:space": "cosine"})

def get_embeddings(texts):
    resp = ollama.embed(model=EMBEDDING_MODEL, input=texts)
    return resp["embeddings"]

def add_note_to_vectorstore(note_id, conference_id, title, content):
    chunks = text_splitter.split_text(content)
    if not chunks:
        return 0
    collection = get_collection()
    ids = [f"{note_id}_chunk_{i}" for i in range(len(chunks))]
    embeddings = get_embeddings(chunks)
    metadatas = [{"note_id": note_id, "conference_id": conference_id, "title": title, "chunk_index": i} for i in range(len(chunks))]
    collection.add(ids=ids, embeddings=embeddings, documents=chunks, metadatas=metadatas)
    return len(chunks)

def delete_note_from_vectorstore(note_id):
    collection = get_collection()
    results = collection.get(where={"note_id": note_id})
    if results["ids"]:
        collection.delete(ids=results["ids"])

def delete_conference_from_vectorstore(conference_id):
    collection = get_collection()
    results = collection.get(where={"conference_id": conference_id})
    if results["ids"]:
        collection.delete(ids=results["ids"])

def query_notes(conference_id, question, n_results=6):
    collection = get_collection()
    
    # Filter by conference_id
    where_filter = {"conference_id": conference_id}
    
    # Count specific to this conference
    conf_docs = collection.get(where=where_filter, limit=1)
    if not conf_docs["ids"]:
        return "No notes have been uploaded to this conference yet. Please upload notes to get started."
        
    query_embedding = get_embeddings([question])[0]
    
    # Query only within this conference
    results = collection.query(
        query_embeddings=[query_embedding], 
        n_results=n_results,
        where=where_filter
    )
    
    if not results["documents"][0]:
        return "No relevant information was found in this conference's notes."
        
    context_parts = []
    for doc, meta in zip(results["documents"][0], results["metadatas"][0]):
        context_parts.append(f"[Source: {meta['title']}]\n{doc}")
    context = "\n\n---\n\n".join(context_parts)
    
    system_prompt = ("You are an assistant that answers questions based on meeting and conference notes. "
                     "Only answer based on the provided context. If the answer is not in the notes, say so. "
                     "Cite source notes in bold. Be concise and professional. Use markdown.")
    
    resp = ollama.chat(model=LLM_MODEL, messages=[
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"Question: {question}\n\nNotes Context:\n{context}"}
    ], options={"temperature": 0.1})
    
    return resp["message"]["content"]

def extract_people(content):
    truncated = content[:6000]
    resp = ollama.chat(model=LLM_MODEL, messages=[
        {"role": "system", "content": "Extract all person names from the text. Return ONLY a JSON array of strings. If none found, return []. No other text."},
        {"role": "user", "content": truncated}
    ], options={"temperature": 0})
    raw = resp["message"]["content"].strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
    try:
        names = json.loads(raw)
        return names if isinstance(names, list) else []
    except json.JSONDecodeError:
        return []
