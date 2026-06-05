// Shared access read-only client
const API_BASE = '/api';

const els = {
  chatMessages: document.getElementById('chat-messages'),
  chatInput: document.getElementById('chat-input'),
  chatSend: document.getElementById('chat-send'),
  chatWelcome: document.getElementById('chat-welcome'),
  suggestions: document.querySelectorAll('.suggestion'),
  badge: document.getElementById('shared-badge'),
  invalidLink: document.getElementById('invalid-link')
};

const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get('token');

document.addEventListener('DOMContentLoaded', validateToken);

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

async function validateToken() {
  if (!token) {
    showInvalid();
    return;
  }
  
  try {
    const res = await fetch(`${API_BASE}/share/${token}/validate`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    
    els.badge.textContent = `Access granted: ${data.name}`;
    setupChat();
    
  } catch (err) {
    showInvalid();
  }
}

function showInvalid() {
  document.querySelector('.shared-chat').style.display = 'none';
  els.invalidLink.style.display = 'block';
  els.badge.style.display = 'none';
}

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
    const res = await fetch(`${API_BASE}/share/${token}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q })
    });
    
    if (!res.ok) throw new Error();
    const data = await res.json();
    
    typingMsg.remove();
    appendMessage('assistant', data.answer);
    
  } catch (err) {
    typingMsg.remove();
    appendMessage('assistant', 'An error occurred while processing your query. The share link might have been revoked.');
  } finally {
    els.chatSend.disabled = false;
  }
}
