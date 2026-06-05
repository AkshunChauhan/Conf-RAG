// Base URL for API
const API_BASE = '/api';

// UI Elements
const els = {
  navItems: document.querySelectorAll('.nav-item'),
  pageSections: document.querySelectorAll('.page-section'),
  uploadArea: document.getElementById('upload-area'),
  fileInput: document.getElementById('file-input'),
  fileName: document.getElementById('file-name'),
  uploadBtn: document.getElementById('upload-btn'),
  noteTitle: document.getElementById('note-title'),
  noteContent: document.getElementById('note-content'),
  notesList: document.getElementById('notes-list'),
  notesCount: document.getElementById('notes-count'),
  peopleList: document.getElementById('people-list'),
  peopleCount: document.getElementById('people-count'),
  chatMessages: document.getElementById('chat-messages'),
  chatInput: document.getElementById('chat-input'),
  chatSend: document.getElementById('chat-send'),
  chatWelcome: document.getElementById('chat-welcome'),
  suggestions: document.querySelectorAll('.suggestion'),
  shareList: document.getElementById('share-list'),
  createShareBtn: document.getElementById('create-share-btn'),
  shareModal: document.getElementById('share-modal'),
  shareName: document.getElementById('share-name'),
  shareCancel: document.getElementById('share-cancel'),
  shareConfirm: document.getElementById('share-confirm'),
  mobileToggle: document.getElementById('mobile-toggle'),
  sidebar: document.getElementById('sidebar'),
  confSelect: document.getElementById('conference-select'),
  newConfBtn: document.getElementById('new-conf-btn'),
  confModal: document.getElementById('conf-modal'),
  confName: document.getElementById('conf-name'),
  confCancel: document.getElementById('conf-cancel'),
  confConfirm: document.getElementById('conf-confirm')
};

// State
let uploadedFile = null;
let activeConferenceId = null;

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  setupUpload();
  setupChat();
  setupShare();
  setupConferences();
  await loadConferences();
});

// Toast Notifications
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Navigation
function setupNavigation() {
  els.navItems.forEach(item => {
    item.addEventListener('click', () => {
      const pageId = item.getAttribute('data-page');
      
      els.navItems.forEach(nav => nav.classList.remove('active'));
      item.classList.add('active');
      
      els.pageSections.forEach(section => section.classList.remove('active'));
      document.getElementById(`page-${pageId}`).classList.add('active');
      
      if (window.innerWidth <= 768) {
        els.sidebar.classList.remove('open');
      }
    });
  });

  if (els.mobileToggle) {
    els.mobileToggle.addEventListener('click', () => {
      els.sidebar.classList.toggle('open');
    });
  }
}

// Load Data
async function loadData() {
  if (!activeConferenceId) return;
  await Promise.all([loadNotes(), loadPeople(), loadShareLinks()]);
}

// Conferences
function setupConferences() {
  els.newConfBtn.addEventListener('click', () => {
    els.confName.value = '';
    els.confModal.classList.add('active');
  });

  els.confCancel.addEventListener('click', () => {
    els.confModal.classList.remove('active');
  });

  els.confConfirm.addEventListener('click', async () => {
    const name = els.confName.value.trim();
    if (!name) return;
    
    els.confConfirm.disabled = true;
    try {
      const res = await fetch(`${API_BASE}/conferences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      
      els.confModal.classList.remove('active');
      showToast('Conference created', 'success');
      await loadConferences(data.id);
    } catch (err) {
      showToast('Failed to create conference', 'error');
    } finally {
      els.confConfirm.disabled = false;
    }
  });

  els.confSelect.addEventListener('change', (e) => {
    activeConferenceId = e.target.value;
    els.chatMessages.innerHTML = '';
    if (els.chatWelcome) {
      els.chatWelcome.style.display = 'flex';
      els.chatMessages.appendChild(els.chatWelcome);
    }
    loadData();
  });
}

async function loadConferences(selectId = null) {
  try {
    const res = await fetch(`${API_BASE}/conferences`);
    const data = await res.json();
    
    if (data.total === 0) {
      els.confSelect.innerHTML = '<option value="">-- Create a Conference --</option>';
      els.confSelect.disabled = true;
      activeConferenceId = null;
    } else {
      els.confSelect.disabled = false;
      els.confSelect.innerHTML = data.conferences.map(c => 
        `<option value="${c.id}">${c.name}</option>`
      ).join('');
      
      if (selectId) {
        els.confSelect.value = selectId;
      }
      activeConferenceId = els.confSelect.value;
      await loadData();
    }
  } catch (err) {
    console.error('Failed to load conferences');
  }
}

// Format Date
function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

// Markdown parser
function parseMarkdown(text) {
  if (!text) return '';
  let html = text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>');
  
  html = html.replace(/^- (.*)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
  
  return `<p>${html}</p>`;
}

// --- Upload & Notes ---
function setupUpload() {
  els.uploadArea.addEventListener('click', () => els.fileInput.click());
  
  els.uploadArea.addEventListener('dragover', e => {
    e.preventDefault();
    els.uploadArea.classList.add('dragover');
  });
  
  els.uploadArea.addEventListener('dragleave', () => {
    els.uploadArea.classList.remove('dragover');
  });
  
  els.uploadArea.addEventListener('drop', e => {
    e.preventDefault();
    els.uploadArea.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  });

  els.fileInput.addEventListener('change', e => {
    if (e.target.files.length) {
      handleFileSelection(e.target.files[0]);
    }
  });

  els.uploadBtn.addEventListener('click', handleUpload);
}

function handleFileSelection(file) {
  const allowed = ['.txt', '.md', '.pdf', '.docx'];
  const isAllowed = allowed.some(ext => file.name.toLowerCase().endsWith(ext));
  
  if (!isAllowed) {
    showToast('Invalid file format. Please upload TXT, MD, PDF, or DOCX', 'error');
    return;
  }
  
  uploadedFile = file;
  els.fileName.textContent = file.name;
  els.fileName.style.display = 'block';
  
  if (!els.noteTitle.value) {
    els.noteTitle.value = file.name.split('.')[0];
  }
}

async function handleUpload() {
  const title = els.noteTitle.value.trim();
  const content = els.noteContent.value.trim();
  
  if (!activeConferenceId) {
    showToast('Please select or create a conference first', 'error');
    return;
  }
  
  if (!title) {
    showToast('Please provide a title for the note', 'error');
    return;
  }
  
  if (!uploadedFile && !content) {
    showToast('Please provide note content or upload a file', 'error');
    return;
  }
  
  const ogText = els.uploadBtn.innerHTML;
  els.uploadBtn.innerHTML = '<div class="spinner"></div> Uploading...';
  els.uploadBtn.disabled = true;
  
  try {
    const formData = new FormData();
    formData.append('conference_id', activeConferenceId);
    formData.append('title', title);
    if (content) formData.append('content', content);
    if (uploadedFile) formData.append('file', uploadedFile);
    
    const res = await fetch(`${API_BASE}/notes`, {
      method: 'POST',
      body: formData
    });
    
    if (!res.ok) throw new Error(await res.text());
    
    showToast('Note uploaded successfully!', 'success');
    
    // Reset form
    els.noteTitle.value = '';
    els.noteContent.value = '';
    uploadedFile = null;
    els.fileName.style.display = 'none';
    els.fileInput.value = '';
    
    // Refresh data
    await loadData();
    
  } catch (err) {
    console.error(err);
    showToast('Failed to upload note', 'error');
  } finally {
    els.uploadBtn.innerHTML = ogText;
    els.uploadBtn.disabled = false;
  }
}

async function loadNotes() {
  if (!activeConferenceId) return;
  try {
    const res = await fetch(`${API_BASE}/notes?conference_id=${activeConferenceId}`);
    const data = await res.json();
    
    els.notesCount.textContent = data.total;
    els.notesCount.style.display = data.total > 0 ? 'inline-block' : 'none';
    
    if (data.total === 0) {
      els.notesList.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          <h3>No notes yet</h3>
          <p>Upload your first meeting or conference note above to get started.</p>
        </div>
      `;
      return;
    }
    
    let html = '<div class="notes-grid">';
    data.notes.forEach(note => {
      html += `
        <div class="note-card">
          <div class="note-card-header">
            <h3>${note.title}</h3>
            <button class="btn btn-icon btn-danger btn-sm" onclick="deleteNote('${note.id}')" title="Delete Note">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            </button>
          </div>
          <div class="note-card-meta">
            <span class="meta-tag">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              ${formatDate(note.created_at)}
            </span>
            <span class="meta-tag">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"/><rect x="9" y="9" width="6" height="6"/></svg>
              ${note.chunk_count} chunks
            </span>
          </div>
          <div class="note-card-preview">${note.content.substring(0, 150)}...</div>
          ${note.people_mentioned.length > 0 ? `
            <div class="note-people">
              ${note.people_mentioned.slice(0, 4).map(p => `<span class="person-chip">${p}</span>`).join('')}
              ${note.people_mentioned.length > 4 ? `<span class="person-chip" style="opacity:0.7">+${note.people_mentioned.length - 4} more</span>` : ''}
            </div>
          ` : ''}
        </div>
      `;
    });
    html += '</div>';
    els.notesList.innerHTML = html;
    
  } catch (err) {
    console.error(err);
    showToast('Failed to load notes', 'error');
  }
}

async function deleteNote(id) {
  if (!confirm('Are you sure you want to delete this note?')) return;
  
  try {
    const res = await fetch(`${API_BASE}/notes/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error();
    showToast('Note deleted', 'success');
    await loadData();
  } catch (err) {
    showToast('Failed to delete note', 'error');
  }
}

// --- People ---
async function loadPeople() {
  if (!activeConferenceId) return;
  try {
    const res = await fetch(`${API_BASE}/people?conference_id=${activeConferenceId}`);
    const data = await res.json();
    
    els.peopleCount.textContent = data.total;
    els.peopleCount.style.display = data.total > 0 ? 'inline-block' : 'none';
    
    if (data.total === 0) {
      els.peopleList.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
          <h3>No people found yet</h3>
          <p>When you upload notes, the AI automatically extracts and lists everyone mentioned.</p>
        </div>
      `;
      return;
    }
    
    let html = '<div class="people-grid">';
    data.people.forEach(person => {
      const initials = person.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      html += `
        <div class="person-card">
          <div class="person-avatar">${initials}</div>
          <h3>${person.name}</h3>
          <div class="person-card-notes">
            <div style="margin-bottom:4px;color:var(--text-2)">Mentioned in ${person.mention_count} notes:</div>
            ${person.note_titles.slice(0, 3).map(t => `<span>${t}</span>`).join('')}
            ${person.note_titles.length > 3 ? `<span>+${person.note_titles.length - 3} more</span>` : ''}
          </div>
        </div>
      `;
    });
    html += '</div>';
    els.peopleList.innerHTML = html;
    
  } catch (err) {
    console.error(err);
  }
}

// --- Chat Q&A ---
function setupChat() {
  els.chatInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleQuery();
    }
  });
  
  els.chatSend.addEventListener('click', handleQuery);
  
  els.suggestions.forEach(btn => {
    btn.addEventListener('click', () => {
      els.chatInput.value = btn.getAttribute('data-q');
      handleQuery();
    });
  });
}

function appendMessage(role, content) {
  if (els.chatWelcome) {
    els.chatWelcome.style.display = 'none';
  }
  
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${role}`;
  
  const avatar = role === 'assistant' 
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`
    : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
  
  const parsedContent = role === 'assistant' ? parseMarkdown(content) : `<p>${content}</p>`;
  
  msgDiv.innerHTML = `
    <div class="msg-avatar">${avatar}</div>
    <div class="msg-bubble">${parsedContent}</div>
  `;
  
  els.chatMessages.appendChild(msgDiv);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  return msgDiv;
}

function appendTyping() {
  const msgDiv = document.createElement('div');
  msgDiv.className = 'message assistant typing';
  msgDiv.innerHTML = `
    <div class="msg-avatar">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
    </div>
    <div class="msg-bubble">
      <div class="typing-indicator"><span></span><span></span><span></span></div>
    </div>
  `;
  els.chatMessages.appendChild(msgDiv);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  return msgDiv;
}

async function handleQuery() {
  const q = els.chatInput.value.trim();
  if (!q) return;
  
  els.chatInput.value = '';
  appendMessage('user', q);
  
  const typingMsg = appendTyping();
  els.chatSend.disabled = true;
  
  try {
    const res = await fetch(`${API_BASE}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conference_id: activeConferenceId, question: q })
    });
    
    if (!res.ok) throw new Error();
    const data = await res.json();
    
    typingMsg.remove();
    appendMessage('assistant', data.answer);
    
  } catch (err) {
    typingMsg.remove();
    appendMessage('assistant', 'Sorry, I encountered an error while processing your query. Please try again.');
  } finally {
    els.chatSend.disabled = false;
  }
}

// --- Share Links ---
function setupShare() {
  els.createShareBtn.addEventListener('click', () => {
    els.shareName.value = '';
    els.shareModal.classList.add('active');
  });
  
  els.shareCancel.addEventListener('click', () => {
    els.shareModal.classList.remove('active');
  });
  
  els.shareConfirm.addEventListener('click', async () => {
    const name = els.shareName.value.trim();
    if (!name) return;
    
    const ogText = els.shareConfirm.innerText;
    els.shareConfirm.innerText = 'Creating...';
    
    try {
      const res = await fetch(`${API_BASE}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conference_id: activeConferenceId, name })
      });
      
      if (!res.ok) throw new Error();
      
      els.shareModal.classList.remove('active');
      showToast('Share link created', 'success');
      await loadShareLinks();
      
    } catch (err) {
      showToast('Failed to create share link', 'error');
    } finally {
      els.shareConfirm.innerText = ogText;
    }
  });
}

async function loadShareLinks() {
  if (!activeConferenceId) return;
  try {
    const res = await fetch(`${API_BASE}/share?conference_id=${activeConferenceId}`);
    const data = await res.json();
    
    if (data.total === 0) {
      els.shareList.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          <h3>No share links yet</h3>
          <p>Create a link to grant others read-only access to query your notes.</p>
        </div>
      `;
      return;
    }
    
    let html = '<div class="share-list">';
    data.links.forEach(link => {
      html += `
        <div class="share-card">
          <div class="share-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>
          </div>
          <div class="share-info">
            <h4>${link.name}</h4>
            <div class="share-url">${link.url}</div>
            <div class="share-date">Created ${formatDate(link.created_at)}</div>
          </div>
          <div class="share-actions">
            <div class="status-${link.is_active ? 'active' : 'inactive'}">
              ${link.is_active ? 'Active' : 'Inactive'}
            </div>
            ${link.is_active ? `
              <button class="btn btn-secondary btn-sm" onclick="copyShareLink('${link.url}')">Copy</button>
              <button class="btn btn-danger btn-sm" onclick="deactivateLink('${link.id}')">Revoke</button>
            ` : ''}
          </div>
        </div>
      `;
    });
    html += '</div>';
    els.shareList.innerHTML = html;
    
  } catch (err) {
    console.error(err);
  }
}

window.copyShareLink = (url) => {
  navigator.clipboard.writeText(url);
  showToast('Link copied to clipboard', 'success');
};

window.deactivateLink = async (id) => {
  if (!confirm('Revoke access for this link? Anyone using it will immediately lose access.')) return;
  try {
    await fetch(`${API_BASE}/share/${id}`, { method: 'DELETE' });
    showToast('Link revoked', 'success');
    await loadShareLinks();
  } catch (err) {
    showToast('Failed to revoke link', 'error');
  }
};
