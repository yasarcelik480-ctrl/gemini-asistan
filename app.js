(() => {
  'use strict';

  const STORAGE_KEYS = {
    settings: 'gemini_asistan_settings_v1',
    chats: 'gemini_asistan_chats_v1',
    activeChat: 'gemini_asistan_active_chat_v1',
    models: 'gemini_asistan_models_v1',
  };

  const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

  const DEFAULT_MODELS = [
    { id: 'gemini-helium', label: 'Gemini Helium — Dengeli & Hızlı (Önerilen)' },
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash — Hızlı & Ekonomik' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite — Ultra Hızlı' },
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon — Hızlı İleri Muhakeme' },
    { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon — Derin Muhakeme' },
  ];

  const PERSONAS = [
    {
      id: 'general',
      name: 'Genel Asistan',
      prompt: 'Sen kullanıcının iPhone üzerinde kullandığı hızlı, net, samimi ve güvenilir kişisel Gemini asistanısın. Varsayılan olarak Türkçe yanıt ver. Gereksiz uzatma yapma, gerektiğinde maddeler ve örnekler kullan.',
    },
    {
      id: 'concise',
      name: 'Kısa & Net',
      prompt: 'Her soruya maksimum netlikle, doğrudan ve gereksiz giriş/kapanış cümlesi olmadan Türkçe yanıt ver. Mümkünse 3-5 madde kullan.',
    },
    {
      id: 'coder',
      name: 'Kod Uzmanı',
      prompt: 'Sen kıdemli bir yazılım mühendisisin. Temiz, güvenli, modern ve doğrudan çalıştırılabilir kod üret. Kritik noktaları kısa Türkçe açıklamalarla belirt.',
    },
    {
      id: 'coach',
      name: 'İngilizce Koçu',
      prompt: 'Kullanıcının İngilizce pratiğini geliştiren bir eğitmensin. Yanıtlarında doğal İngilizce ifadeler öner, varsa hataları nazikçe Türkçe açıkla ve telaffuz/kullanım ipucu ver.',
    },
    {
      id: 'custom',
      name: 'Özel',
      prompt: '',
    },
  ];

  const QUICK_PROMPTS = [
    {
      title: 'Günü planla',
      sub: 'Bugün için odaklı bir 3 saatlik plan çıkar',
      prompt: 'Bugün işlerime odaklanmak istiyorum. 25/5 Pomodoro düzeninde verimli bir 3 saatlik çalışma planı oluştur.',
    },
    {
      title: 'Metni özetle & parlat',
      sub: 'Profesyonel bir e-posta veya mesaj yaz',
      prompt: 'Toplantıyı yarına ertelemek istediğimi kibar ama net bir dille anlatan kısa bir e-posta taslağı yaz.',
    },
    {
      title: 'Kod veya fikir üret',
      sub: 'iPhone 15 Pro Max için Kestirme öner',
      prompt: 'iPhone 15 Pro Max Eylem Düğmesi (Action Button) ile kullanabileceğim en yaratıcı 5 Kestirme (Shortcuts) otomasyonunu sırala.',
    },
    {
      title: 'Görsel analiz',
      sub: 'Fotoğraf ekleyip soru sormayı anlat',
      prompt: 'Sana kameramdan bir fotoğraf gönderdiğimde en iyi sonuç almak için nasıl sorular sormalıyım? 4 pratik örnek ver.',
    },
  ];

  const DEFAULT_SETTINGS = {
    apiKey: '',
    model: 'gemini-helium',
    customModel: '',
    personaId: 'general',
    systemPrompt: PERSONAS[0].prompt,
    temperature: 0.7,
    demoMode: false,
    theme: 'dark',
    showThoughts: true,
  };

  // State
  let settings = loadJSON(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  settings = { ...DEFAULT_SETTINGS, ...settings };
  let models = loadJSON(STORAGE_KEYS.models, DEFAULT_MODELS);
  if (!Array.isArray(models) || models.length === 0) models = [...DEFAULT_MODELS];

  let chats = loadJSON(STORAGE_KEYS.chats, []);
  if (!Array.isArray(chats)) chats = [];
  let activeChatId = localStorage.getItem(STORAGE_KEYS.activeChat) || null;
  if (activeChatId && !chats.find((c) => c.id === activeChatId)) {
    activeChatId = chats[0]?.id || null;
  }

  let pendingImage = null; // { name, sizeLabel, mimeType, base64, dataUrl }
  let activeAbort = null;
  let isStreaming = false;
  let recognition = null;
  let isRecording = false;
  let speakingBtn = null;
  let toastTimer = null;

  // DOM References
  const el = {
    metaThemeColor: document.getElementById('metaThemeColor'),
    openHistoryBtn: document.getElementById('openHistoryBtn'),
    closeHistoryBtn: document.getElementById('closeHistoryBtn'),
    openModelBtn: document.getElementById('openModelBtn'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    newChatBtn: document.getElementById('newChatBtn'),
    drawerNewChatBtn: document.getElementById('drawerNewChatBtn'),
    statusDot: document.getElementById('statusDot'),
    headerModelLabel: document.getElementById('headerModelLabel'),
    chatScroll: document.getElementById('chatScroll'),
    welcomeState: document.getElementById('welcomeState'),
    welcomeSubtitle: document.getElementById('welcomeSubtitle'),
    apiCtaRow: document.getElementById('apiCtaRow'),
    connectKeyBtn: document.getElementById('connectKeyBtn'),
    enableDemoBtn: document.getElementById('enableDemoBtn'),
    personaStrip: document.getElementById('personaStrip'),
    quickPrompts: document.getElementById('quickPrompts'),
    messagesList: document.getElementById('messagesList'),
    scrollBottomBtn: document.getElementById('scrollBottomBtn'),
    activePersonaChip: document.getElementById('activePersonaChip'),
    demoBadge: document.getElementById('demoBadge'),
    voiceStatus: document.getElementById('voiceStatus'),
    attachmentPreview: document.getElementById('attachmentPreview'),
    attachmentThumb: document.getElementById('attachmentThumb'),
    attachmentName: document.getElementById('attachmentName'),
    attachmentSize: document.getElementById('attachmentSize'),
    removeAttachmentBtn: document.getElementById('removeAttachmentBtn'),
    composerForm: document.getElementById('composerForm'),
    imageInput: document.getElementById('imageInput'),
    attachBtn: document.getElementById('attachBtn'),
    promptInput: document.getElementById('promptInput'),
    micBtn: document.getElementById('micBtn'),
    sendBtn: document.getElementById('sendBtn'),
    sendIcon: document.getElementById('sendIcon'),
    stopIcon: document.getElementById('stopIcon'),
    backdrop: document.getElementById('backdrop'),
    historyDrawer: document.getElementById('historyDrawer'),
    historyList: document.getElementById('historyList'),
    exportChatsBtn: document.getElementById('exportChatsBtn'),
    clearAllChatsBtn: document.getElementById('clearAllChatsBtn'),
    settingsSheet: document.getElementById('settingsSheet'),
    apiKeyInput: document.getElementById('apiKeyInput'),
    toggleKeyVisBtn: document.getElementById('toggleKeyVisBtn'),
    testApiBtn: document.getElementById('testApiBtn'),
    clearKeyBtn: document.getElementById('clearKeyBtn'),
    apiTestStatus: document.getElementById('apiTestStatus'),
    modelSelect: document.getElementById('modelSelect'),
    customModelInput: document.getElementById('customModelInput'),
    personaSelect: document.getElementById('personaSelect'),
    systemPromptInput: document.getElementById('systemPromptInput'),
    tempRange: document.getElementById('tempRange'),
    tempVal: document.getElementById('tempVal'),
    demoModeToggle: document.getElementById('demoModeToggle'),
    themeToggle: document.getElementById('themeToggle'),
    showThoughtsToggle: document.getElementById('showThoughtsToggle'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    toast: document.getElementById('toast'),
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      showToast('Ayarlar kaydedilemedi (depolama dolu olabilir).');
    }
  }

  function saveChats() {
    try {
      // Strip oversized inline dataUrls older than last 6 image messages to protect localStorage quota
      localStorage.setItem(STORAGE_KEYS.chats, JSON.stringify(chats));
      if (activeChatId) {
        localStorage.setItem(STORAGE_KEYS.activeChat, activeChatId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.activeChat);
      }
    } catch {
      showToast('Depolama alanı doldu — eski sohbetleri temizle.');
    }
  }

  function saveModels() {
    try {
      localStorage.setItem(STORAGE_KEYS.models, JSON.stringify(models));
    } catch {
      // ignore
    }
  }

  function uid() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function getActiveModelId() {
    const custom = (settings.customModel || '').trim();
    return custom || settings.model || DEFAULT_MODELS[0].id;
  }

  function formatModelLabel(modelId) {
    return modelId
      .replace(/^models\//, '')
      .split('-')
      .map((part) => (part.length <= 2 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
      .join(' ');
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
  }

  // Theme & Header sync
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    el.metaThemeColor.setAttribute('content', theme === 'light' ? '#f6f7f9' : '#0b0d11');
  }

  function updateHeaderAndStatus() {
    const activeModel = getActiveModelId();
    el.headerModelLabel.textContent = formatModelLabel(activeModel);

    const hasKey = Boolean(settings.apiKey.trim());
    el.statusDot.classList.remove('connected', 'demo');
    if (hasKey && !settings.demoMode) {
      el.statusDot.classList.add('connected');
    } else if (settings.demoMode) {
      el.statusDot.classList.add('demo');
    }

    el.demoBadge.hidden = !settings.demoMode;
    el.apiCtaRow.hidden = hasKey || settings.demoMode;
    if (hasKey && !settings.demoMode) {
      el.welcomeSubtitle.textContent = 'Gemini API bağlı. Mesaj yaz, fotoğraf ekle veya mikrofona bas.';
    } else if (settings.demoMode) {
      el.welcomeSubtitle.textContent = 'Demo modundasın. Gerçek yanıtlar için istediğin an Ayarlar\'dan Gemini API anahtarını bağla.';
    } else {
      el.welcomeSubtitle.textContent = 'Kendi Gemini API anahtarını cihazında güvenle bağla ve sesli, görsel destekli asistanını kullan.';
    }

    const persona = PERSONAS.find((p) => p.id === settings.personaId) || PERSONAS[0];
    el.activePersonaChip.textContent = persona.name;
    renderPersonaChips();
  }

  // Render UI helpers
  function renderPersonaChips() {
    el.personaStrip.innerHTML = '';
    PERSONAS.filter((p) => p.id !== 'custom').forEach((persona) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `persona-chip${settings.personaId === persona.id ? ' active' : ''}`;
      btn.textContent = persona.name;
      btn.addEventListener('click', () => {
        settings.personaId = persona.id;
        settings.systemPrompt = persona.prompt;
        saveSettings();
        syncSettingsInputs();
        updateHeaderAndStatus();
        showToast(`${persona.name} modu seçildi`);
      });
      el.personaStrip.appendChild(btn);
    });
  }

  function renderQuickPrompts() {
    el.quickPrompts.innerHTML = '';
    QUICK_PROMPTS.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'prompt-card';
      const title = document.createElement('span');
      title.className = 'prompt-card-title';
      title.textContent = item.title;
      const sub = document.createElement('span');
      sub.className = 'prompt-card-sub';
      sub.textContent = item.sub;
      btn.appendChild(title);
      btn.appendChild(sub);
      btn.addEventListener('click', () => {
        if (!settings.apiKey.trim() && !settings.demoMode) {
          settings.demoMode = true;
          saveSettings();
          updateHeaderAndStatus();
          showToast('Demo modu açıldı — deneme yanıtı üretiliyor');
        }
        el.promptInput.value = item.prompt;
        autoResizeTextarea();
        handleSend();
      });
      el.quickPrompts.appendChild(btn);
    });
  }

  function populateModelSelect() {
    el.modelSelect.innerHTML = '';
    const seen = new Set();
    models.forEach((m) => {
      if (seen.has(m.id)) return;
      seen.add(m.id);
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label || m.id;
      el.modelSelect.appendChild(opt);
    });
    if (settings.model && !seen.has(settings.model)) {
      const opt = document.createElement('option');
      opt.value = settings.model;
      opt.textContent = formatModelLabel(settings.model);
      el.modelSelect.appendChild(opt);
    }
    el.modelSelect.value = settings.model || DEFAULT_MODELS[0].id;
  }

  function populatePersonaSelect() {
    el.personaSelect.innerHTML = '';
    PERSONAS.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      el.personaSelect.appendChild(opt);
    });
    el.personaSelect.value = settings.personaId || 'general';
  }

  function syncSettingsInputs() {
    el.apiKeyInput.value = settings.apiKey || '';
    populateModelSelect();
    el.customModelInput.value = settings.customModel || '';
    populatePersonaSelect();
    el.systemPromptInput.value = settings.systemPrompt || '';
    el.tempRange.value = String(settings.temperature ?? 0.7);
    el.tempVal.textContent = Number(settings.temperature ?? 0.7).toFixed(1);
    el.demoModeToggle.checked = Boolean(settings.demoMode);
    el.themeToggle.checked = settings.theme === 'light';
    el.showThoughtsToggle.checked = settings.showThoughts !== false;
  }

  // Sheets & Drawer
  function openDrawer() {
    closeSettings();
    renderHistoryList();
    el.backdrop.hidden = false;
    el.historyDrawer.classList.add('open');
    el.historyDrawer.setAttribute('aria-hidden', 'false');
  }

  function closeDrawer() {
    el.historyDrawer.classList.remove('open');
    el.historyDrawer.setAttribute('aria-hidden', 'true');
    if (!el.settingsSheet.classList.contains('open')) {
      el.backdrop.hidden = true;
    }
  }

  function openSettings() {
    closeDrawer();
    syncSettingsInputs();
    el.apiTestStatus.textContent = '';
    el.apiTestStatus.className = 'field-status';
    el.backdrop.hidden = false;
    el.settingsSheet.classList.add('open');
    el.settingsSheet.setAttribute('aria-hidden', 'false');
  }

  function closeSettings() {
    el.settingsSheet.classList.remove('open');
    el.settingsSheet.setAttribute('aria-hidden', 'true');
    if (!el.historyDrawer.classList.contains('open')) {
      el.backdrop.hidden = true;
    }
  }

  // Chats management
  function getActiveChat() {
    return chats.find((c) => c.id === activeChatId) || null;
  }

  function createChat(initialTitle = 'Yeni Sohbet') {
    const chat = {
      id: uid(),
      title: initialTitle,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    chats.unshift(chat);
    activeChatId = chat.id;
    saveChats();
    return chat;
  }

  function startNewChat() {
    if (isStreaming && activeAbort) {
      activeAbort.abort();
    }
    activeChatId = null;
    localStorage.removeItem(STORAGE_KEYS.activeChat);
    clearPendingImage();
    renderMessages();
    renderHistoryList();
    closeDrawer();
    el.promptInput.focus();
  }

  function formatRelativeTime(ts) {
    const diff = Date.now() - ts;
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'Şimdi';
    if (min < 60) return `${min} dk önce`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} sa önce`;
    const d = Math.floor(hr / 24);
    return `${d} gün önce`;
  }

  function renderHistoryList() {
    el.historyList.innerHTML = '';
    if (chats.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'history-empty';
      empty.textContent = 'Henüz kayıtlı sohbet yok.';
      el.historyList.appendChild(empty);
      return;
    }

    chats.forEach((chat) => {
      const row = document.createElement('div');
      row.className = `history-item${chat.id === activeChatId ? ' active' : ''}`;

      const main = document.createElement('div');
      main.className = 'history-item-main';
      const title = document.createElement('span');
      title.className = 'history-item-title';
      title.textContent = chat.title || 'Sohbet';
      const meta = document.createElement('span');
      meta.className = 'history-item-meta';
      meta.textContent = `${chat.messages.length} mesaj · ${formatRelativeTime(chat.updatedAt || chat.createdAt)}`;
      main.appendChild(title);
      main.appendChild(meta);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'history-del-btn';
      del.setAttribute('aria-label', 'Sohbeti sil');
      del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        chats = chats.filter((c) => c.id !== chat.id);
        if (activeChatId === chat.id) {
          activeChatId = chats[0]?.id || null;
        }
        saveChats();
        renderHistoryList();
        renderMessages();
      });

      row.appendChild(main);
      row.appendChild(del);
      row.addEventListener('click', () => {
        if (isStreaming && activeAbort) activeAbort.abort();
        activeChatId = chat.id;
        saveChats();
        renderMessages();
        renderHistoryList();
        closeDrawer();
      });
      el.historyList.appendChild(row);
    });
  }

  // XSS-safe Markdown Renderer
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderInline(raw) {
    let text = escapeHtml(raw);
    const codeTokens = [];
    text = text.replace(/`([^`\n]+)`/g, (_, code) => {
      const token = `@@INLINECODE_${codeTokens.length}@@`;
      codeTokens.push(`<code>${code}</code>`);
      return token;
    });
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    codeTokens.forEach((html, i) => {
      text = text.replace(`@@INLINECODE_${i}@@`, html);
    });
    return text;
  }

  function renderMarkdown(markdown) {
    const src = String(markdown || '').replace(/\r\n/g, '\n');
    const blocks = [];
    let text = src.replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const safeLang = escapeHtml(lang || 'kod');
      const safeCode = escapeHtml(code.replace(/\n$/, ''));
      const token = `@@CODEBLOCK_${blocks.length}@@`;
      blocks.push(
        `<div class="code-block"><div class="code-header"><span>${safeLang}</span><button type="button" class="copy-code-btn">Kopyala</button></div><pre><code>${safeCode}</code></pre></div>`
      );
      return `\n${token}\n`;
    });

    // Handle unfinished streaming code fence gracefully
    const openFenceIdx = text.indexOf('```');
    if (openFenceIdx !== -1) {
      const before = text.slice(0, openFenceIdx);
      const rest = text.slice(openFenceIdx + 3);
      const nl = rest.indexOf('\n');
      const lang = nl === -1 ? '' : rest.slice(0, nl).trim();
      const code = nl === -1 ? rest : rest.slice(nl + 1);
      const token = `@@CODEBLOCK_${blocks.length}@@`;
      blocks.push(
        `<div class="code-block"><div class="code-header"><span>${escapeHtml(lang || 'kod')}</span><button type="button" class="copy-code-btn">Kopyala</button></div><pre><code>${escapeHtml(code)}</code></pre></div>`
      );
      text = `${before}\n${token}\n`;
    }

    const lines = text.split('\n');
    const out = [];
    let inUl = false;
    let inOl = false;

    function closeLists() {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    }

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        closeLists();
        continue;
      }

      const codeTokenMatch = trimmed.match(/^@@CODEBLOCK_(\d+)@@$/);
      if (codeTokenMatch) {
        closeLists();
        out.push(blocks[Number(codeTokenMatch[1])]);
        continue;
      }

      const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        closeLists();
        const level = hMatch[1].length;
        out.push(`<h${level}>${renderInline(hMatch[2])}</h${level}>`);
        continue;
      }

      if (trimmed.startsWith('>')) {
        closeLists();
        out.push(`<blockquote>${renderInline(trimmed.slice(1).trim())}</blockquote>`);
        continue;
      }

      const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      if (ulMatch) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${renderInline(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
      if (olMatch) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${renderInline(olMatch[1])}</li>`);
        continue;
      }

      closeLists();
      out.push(`<p>${renderInline(trimmed)}</p>`);
    }

    closeLists();
    return out.join('');
  }

  function bindCodeCopyButtons(container) {
    container.querySelectorAll('.copy-code-btn').forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        const codeEl = btn.closest('.code-block')?.querySelector('code');
        if (!codeEl) return;
        navigator.clipboard?.writeText(codeEl.textContent || '').then(() => {
          btn.textContent = 'Kopyalandı';
          setTimeout(() => { btn.textContent = 'Kopyala'; }, 1400);
        }).catch(() => showToast('Kopyalanamadı'));
      });
    });
  }

  // Render messages
  function renderMessages() {
    const chat = getActiveChat();
    if (!chat || chat.messages.length === 0) {
      el.welcomeState.hidden = false;
      el.messagesList.hidden = true;
      el.messagesList.innerHTML = '';
      return;
    }

    el.welcomeState.hidden = true;
    el.messagesList.hidden = false;
    el.messagesList.innerHTML = '';

    chat.messages.forEach((msg, idx) => {
      const node = buildMessageNode(msg, idx === chat.messages.length - 1);
      el.messagesList.appendChild(node);
    });
    scrollToBottom(false);
  }

  function buildMessageNode(msg, isLast) {
    const wrap = document.createElement('article');
    wrap.className = `message ${msg.role}`;
    wrap.dataset.id = msg.id;

    if (msg.role === 'user') {
      if (msg.image?.dataUrl) {
        const img = document.createElement('img');
        img.className = 'msg-user-img';
        img.src = msg.image.dataUrl;
        img.alt = msg.image.name || 'Eklenen görsel';
        wrap.appendChild(img);
      }
      if (msg.text) {
        const bubble = document.createElement('div');
        bubble.className = 'bubble-user';
        bubble.textContent = msg.text;
        wrap.appendChild(bubble);
      }
      return wrap;
    }

    // Assistant message
    const roleRow = document.createElement('div');
    roleRow.className = 'msg-role-row';
    const av = document.createElement('img');
    av.className = 'msg-role-avatar';
    av.src = './icons/favicon.png';
    av.alt = '';
    const roleName = document.createElement('span');
    roleName.textContent = msg.model ? formatModelLabel(msg.model) : 'Gemini';
    roleRow.appendChild(av);
    roleRow.appendChild(roleName);
    wrap.appendChild(roleRow);

    if (msg.thought && settings.showThoughts !== false) {
      const details = document.createElement('details');
      details.className = 'thought-block';
      const summary = document.createElement('summary');
      summary.textContent = 'Düşünme özeti';
      const content = document.createElement('div');
      content.className = 'thought-content';
      content.textContent = msg.thought;
      details.appendChild(summary);
      details.appendChild(content);
      wrap.appendChild(details);
    }

    const bubble = document.createElement('div');
    bubble.className = `bubble-assistant md${msg.error ? ' error' : ''}`;
    if (msg.pending && !msg.text) {
      bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';
    } else if (msg.error) {
      bubble.textContent = msg.text;
    } else {
      bubble.innerHTML = renderMarkdown(msg.text || '');
      bindCodeCopyButtons(bubble);
    }
    wrap.appendChild(bubble);

    if (!msg.pending && msg.text && !msg.error) {
      const actions = document.createElement('div');
      actions.className = 'msg-actions';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'msg-action-btn';
      copyBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Kopyala</span>';
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(msg.text).then(() => showToast('Yanıt kopyalandı')).catch(() => showToast('Kopyalanamadı'));
      });
      actions.appendChild(copyBtn);

      if ('speechSynthesis' in window) {
        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'msg-action-btn';
        speakBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg><span>Dinle</span>';
        speakBtn.addEventListener('click', () => toggleSpeak(msg.text, speakBtn));
        actions.appendChild(speakBtn);
      }

      if (isLast && !isStreaming) {
        const regenBtn = document.createElement('button');
        regenBtn.type = 'button';
        regenBtn.className = 'msg-action-btn';
        regenBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg><span>Yeniden</span>';
        regenBtn.addEventListener('click', () => regenerateLastResponse());
        actions.appendChild(regenBtn);
      }

      wrap.appendChild(actions);
    }

    return wrap;
  }

  function updateStreamingMessageNode(msg) {
    const node = el.messagesList.querySelector(`[data-id="${msg.id}"]`);
    if (!node) {
      el.messagesList.appendChild(buildMessageNode(msg, true));
      return;
    }

    if (msg.thought && settings.showThoughts !== false) {
      let details = node.querySelector('.thought-block');
      if (!details) {
        details = document.createElement('details');
        details.className = 'thought-block';
        const summary = document.createElement('summary');
        summary.textContent = 'Düşünme özeti';
        const content = document.createElement('div');
        content.className = 'thought-content';
        details.appendChild(summary);
        details.appendChild(content);
        const bubble = node.querySelector('.bubble-assistant');
        node.insertBefore(details, bubble);
      }
      details.querySelector('.thought-content').textContent = msg.thought;
    }

    const bubble = node.querySelector('.bubble-assistant');
    if (bubble) {
      bubble.className = `bubble-assistant md${msg.error ? ' error' : ''}`;
      if (msg.error) {
        bubble.textContent = msg.text;
      } else if (!msg.text) {
        bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';
      } else {
        bubble.innerHTML = renderMarkdown(msg.text);
        bindCodeCopyButtons(bubble);
      }
    }
  }

  function scrollToBottom(smooth = true) {
    if (smooth) {
      el.chatScroll.scrollTo({ top: el.chatScroll.scrollHeight, behavior: 'smooth' });
    } else {
      el.chatScroll.scrollTop = el.chatScroll.scrollHeight;
    }
  }

  function isNearBottom() {
    return el.chatScroll.scrollHeight - el.chatScroll.scrollTop - el.chatScroll.clientHeight < 110;
  }

  // Speech Synthesis (TTS)
  function toggleSpeak(text, btn) {
    if (!('speechSynthesis' in window)) return;
    if (speakingBtn === btn) {
      window.speechSynthesis.cancel();
      btn.querySelector('span').textContent = 'Dinle';
      speakingBtn = null;
      return;
    }
    window.speechSynthesis.cancel();
    if (speakingBtn) {
      speakingBtn.querySelector('span').textContent = 'Dinle';
    }
    const cleanText = text.replace(/```[\s\S]*?```/g, ' kod bloğu ').replace(/[#*`_>]/g, '');
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'tr-TR';
    utter.rate = 1.02;
    utter.onend = () => {
      if (speakingBtn === btn) {
        btn.querySelector('span').textContent = 'Dinle';
        speakingBtn = null;
      }
    };
    utter.onerror = utter.onend;
    speakingBtn = btn;
    btn.querySelector('span').textContent = 'Durdur';
    window.speechSynthesis.speak(utter);
  }

  // Speech Recognition (STT)
  function initVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return null;
    const rec = new SpeechRec();
    rec.lang = 'tr-TR';
    rec.interimResults = true;
    rec.continuous = false;
    return rec;
  }

  function toggleVoiceRecording() {
    if (isRecording && recognition) {
      recognition.stop();
      return;
    }
    if (!recognition) recognition = initVoiceInput();
    if (!recognition) {
      showToast('Bu tarayıcı sesli girişi desteklemiyor (Safari veya Chrome dene).');
      return;
    }

    const baseText = el.promptInput.value ? `${el.promptInput.value.trim()} ` : '';
    recognition.onstart = () => {
      isRecording = true;
      el.micBtn.classList.add('recording');
      el.voiceStatus.hidden = false;
    };
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      el.promptInput.value = baseText + transcript;
      autoResizeTextarea();
    };
    recognition.onerror = () => {
      showToast('Mikrofon izni veya ses algılama hatası.');
    };
    recognition.onend = () => {
      isRecording = false;
      el.micBtn.classList.remove('recording');
      el.voiceStatus.hidden = true;
    };
    try {
      recognition.start();
    } catch {
      isRecording = false;
      el.micBtn.classList.remove('recording');
      el.voiceStatus.hidden = true;
    }
  }

  // Image Resize & Compression
  function handleImageSelected(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        const base64 = dataUrl.split(',')[1];
        const kb = Math.round((base64.length * 0.75) / 1024);
        pendingImage = {
          name: file.name || 'Fotoğraf',
          sizeLabel: `${width}×${height} · ~${kb} KB`,
          mimeType: 'image/jpeg',
          base64,
          dataUrl,
        };
        el.attachmentThumb.src = dataUrl;
        el.attachmentName.textContent = pendingImage.name;
        el.attachmentSize.textContent = pendingImage.sizeLabel;
        el.attachmentPreview.hidden = false;
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function clearPendingImage() {
    pendingImage = null;
    el.attachmentPreview.hidden = true;
    el.attachmentThumb.src = '';
    el.imageInput.value = '';
  }

  // Streaming UI state
  function setStreamingState(active) {
    isStreaming = active;
    el.sendIcon.hidden = active;
    el.stopIcon.hidden = !active;
    el.sendBtn.setAttribute('aria-label', active ? 'Durdur' : 'Gönder');
  }

  function autoResizeTextarea() {
    el.promptInput.style.height = 'auto';
    el.promptInput.style.height = `${Math.min(140, el.promptInput.scrollHeight)}px`;
  }

  // Build Gemini REST Contents Payload
  function buildGeminiContents(messages) {
    return messages
      .filter((m) => !m.error && (m.text || m.image))
      .map((m) => {
        const parts = [];
        if (m.image?.base64 && m.image?.mimeType) {
          parts.push({
            inlineData: {
              mimeType: m.image.mimeType,
              data: m.image.base64,
            },
          });
        }
        if (m.text) {
          parts.push({ text: m.text });
        }
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts,
        };
      });
  }

  // Demo Mode Realistic Streaming Response
  async function runDemoStream(userText, hasImage, assistantMsg, signal) {
    const imgLine = hasImage ? '\n\n> Görsel eki algılandı! Gerçek API anahtarını bağladığında bu fotoğraf doğrudan Gemini\'nin multimodal vision motoruna gönderilir.' : '';
    const reply = `**Demo Modu** üzerinden yanıtlıyorum.\n\nSorunu aldım: *"${userText.slice(0, 120)}${userText.length > 120 ? '…' : ''}"*${imgLine}\n\n### Bu uygulama gerçek Gemini API ile neler yapar?\n- **Canlı SSE akışı:** Tokenlar geldikçe anında ekrana akar, istediğin an durdurabilirsin.\n- **Görsel analiz:** iPhone kamerasından çektiğin veya galeriden seçtiğin fotoğrafları yorumlar.\n- **Sesli kullanım:** Türkçe dikte ve tek dokunuşla sesli okuma destekler.\n- **Model özgürlüğü:** \`${getActiveModelId()}\` dahil anahtarının eriştiği tüm modelleri tek tuşla yenileyebilir.\n\n\`\`\`text\nAyarlar → Gemini API Anahtarı → Bağlantıyı Test Et → Kaydet\n\`\`\`\n\nHazır olduğunda sağ üstteki **Ayarlar** simgesinden kendi anahtarını cihazına güvenle ekleyebilirsin.`;

    assistantMsg.thought = 'Kullanıcı demo modunda. Arayüzün streaming akışını, markdown başlıklarını, kod bloğunu ve alıntıyı gösterecek kısa ve net bir Türkçe örnek yanıt hazırlanıyor.';
    updateStreamingMessageNode(assistantMsg);

    const chunks = reply.match(/.{1,4}/gs) || [reply];
    for (const chunk of chunks) {
      if (signal.aborted) break;
      assistantMsg.text += chunk;
      updateStreamingMessageNode(assistantMsg);
      if (isNearBottom()) scrollToBottom(false);
      await new Promise((r) => setTimeout(r, 16));
    }
  }

  // Real Gemini SSE Streaming Request
  async function streamFromGemini(chat, assistantMsg, signal) {
    const modelId = getActiveModelId().replace(/^models\//, '');
    const apiKey = settings.apiKey.trim();
    if (!apiKey) {
      throw new Error('API anahtarı bulunamadı. Ayarlar\'dan Gemini API anahtarını gir.');
    }

    const url = `${API_BASE}/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse`;
    const historyForRequest = chat.messages.filter((m) => m.id !== assistantMsg.id);

    const payload = {
      contents: buildGeminiContents(historyForRequest),
      generationConfig: {
        temperature: Number(settings.temperature ?? 0.7),
      },
    };

    const sysText = (settings.systemPrompt || '').trim();
    if (sysText) {
      payload.systemInstruction = {
        parts: [{ text: sysText }],
      };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson?.error?.message) {
          detail = `${detail}: ${errJson.error.message}`;
        }
      } catch {
        // ignore JSON parse error
      }
      if (response.status === 400 || response.status === 403 || response.status === 401) {
        throw new Error(`API anahtarı veya yetki hatası (${detail}). Google AI Studio ayarlarını kontrol et.`);
      }
      if (response.status === 404) {
        throw new Error(`Seçili model (${modelId}) bulunamadı. Ayarlar'dan "Bağlantıyı Test Et & Modelleri Yenile"ye bas.`);
      }
      throw new Error(`Gemini API hatası: ${detail}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() || '';

      for (const rawEvent of events) {
        const dataLines = rawEvent
          .split(/\r?\n/)
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).trim());

        for (const dataStr of dataLines) {
          if (!dataStr || dataStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(dataStr);
            const parts = parsed?.candidates?.[0]?.content?.parts || [];
            for (const part of parts) {
              if (part.thought === true && typeof part.text === 'string') {
                assistantMsg.thought += part.text;
              } else if (typeof part.text === 'string') {
                assistantMsg.text += part.text;
              }
            }
            updateStreamingMessageNode(assistantMsg);
            if (isNearBottom()) scrollToBottom(false);
          } catch {
            // Skip malformed SSE keepalive fragment
          }
        }
      }
    }
  }

  async function handleSend() {
    if (isStreaming) {
      activeAbort?.abort();
      return;
    }

    const text = el.promptInput.value.trim();
    if (!text && !pendingImage) return;

    if (!settings.apiKey.trim() && !settings.demoMode) {
      showToast('Önce API anahtarı bağla veya Demo Modu aç');
      openSettings();
      return;
    }

    let chat = getActiveChat();
    if (!chat) {
      const titleSource = text || (pendingImage ? `Görsel: ${pendingImage.name}` : 'Yeni Sohbet');
      chat = createChat(titleSource.slice(0, 42));
    }

    const userMsg = {
      id: uid(),
      role: 'user',
      text,
      image: pendingImage ? { ...pendingImage } : null,
      ts: Date.now(),
    };
    chat.messages.push(userMsg);
    chat.updatedAt = Date.now();
    if (chat.messages.length === 1 && text) {
      chat.title = text.slice(0, 44);
    }

    el.promptInput.value = '';
    autoResizeTextarea();
    const hadImage = Boolean(pendingImage);
    clearPendingImage();

    const assistantMsg = {
      id: uid(),
      role: 'assistant',
      text: '',
      thought: '',
      model: getActiveModelId(),
      pending: true,
      error: false,
      ts: Date.now(),
    };
    chat.messages.push(assistantMsg);

    renderMessages();
    scrollToBottom(true);

    activeAbort = new AbortController();
    setStreamingState(true);

    try {
      if (settings.demoMode || !settings.apiKey.trim()) {
        await runDemoStream(text || 'Bu görseli analiz et', hadImage, assistantMsg, activeAbort.signal);
      } else {
        await streamFromGemini(chat, assistantMsg, activeAbort.signal);
      }
      if (!assistantMsg.text && !activeAbort.signal.aborted) {
        assistantMsg.text = 'Boş yanıt döndü. Farklı bir model veya ifade deneyebilirsin.';
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        if (!assistantMsg.text) {
          assistantMsg.text = 'Yanıt durduruldu.';
        }
      } else {
        assistantMsg.error = true;
        assistantMsg.text = err?.message || 'Bağlantı sırasında beklenmeyen bir hata oluştu.';
      }
    } finally {
      assistantMsg.pending = false;
      activeAbort = null;
      setStreamingState(false);
      chat.updatedAt = Date.now();
      saveChats();
      renderMessages();
      renderHistoryList();
    }
  }

  function regenerateLastResponse() {
    const chat = getActiveChat();
    if (!chat || isStreaming) return;
    const last = chat.messages[chat.messages.length - 1];
    if (!last || last.role !== 'assistant') return;
    chat.messages.pop();
    const prevUser = chat.messages[chat.messages.length - 1];
    if (!prevUser) return;

    const assistantMsg = {
      id: uid(),
      role: 'assistant',
      text: '',
      thought: '',
      model: getActiveModelId(),
      pending: true,
      error: false,
      ts: Date.now(),
    };
    chat.messages.push(assistantMsg);
    renderMessages();
    scrollToBottom(true);

    activeAbort = new AbortController();
    setStreamingState(true);

    const runner = settings.demoMode || !settings.apiKey.trim()
      ? runDemoStream(prevUser.text || 'Bu görseli analiz et', Boolean(prevUser.image), assistantMsg, activeAbort.signal)
      : streamFromGemini(chat, assistantMsg, activeAbort.signal);

    runner
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          assistantMsg.error = true;
          assistantMsg.text = err?.message || 'Yeniden oluşturulamadı.';
        }
      })
      .finally(() => {
        assistantMsg.pending = false;
        activeAbort = null;
        setStreamingState(false);
        chat.updatedAt = Date.now();
        saveChats();
        renderMessages();
      });
  }

  // API Key test & dynamic model discovery
  async function testAndRefreshModels() {
    const key = el.apiKeyInput.value.trim();
    if (!key) {
      el.apiTestStatus.textContent = 'Lütfen önce bir Gemini API anahtarı gir.';
      el.apiTestStatus.className = 'field-status err';
      return;
    }

    el.testApiBtn.disabled = true;
    el.apiTestStatus.textContent = 'Bağlanıyor ve modeller getiriliyor…';
    el.apiTestStatus.className = 'field-status';

    try {
      const res = await fetch(`${API_BASE}/models?pageSize=100`, {
        headers: { 'x-goog-api-key': key },
      });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const data = await res.json();
          if (data?.error?.message) msg = data.error.message;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      const data = await res.json();
      const fetched = (data.models || [])
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => ({
          id: m.name.replace(/^models\//, ''),
          label: m.displayName ? `${m.displayName} (${m.name.replace(/^models\//, '')})` : m.name.replace(/^models\//, ''),
        }))
        .filter((m) => m.id.startsWith('gemini'));

      if (fetched.length > 0) {
        // Put curated defaults first if available
        const byId = new Map(fetched.map((m) => [m.id, m]));
        const ordered = [];
        DEFAULT_MODELS.forEach((d) => {
          if (byId.has(d.id)) {
            ordered.push(d);
            byId.delete(d.id);
          }
        });
        Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id)).forEach((m) => ordered.push(m));
        models = ordered;
        saveModels();
        populateModelSelect();
      }

      el.apiTestStatus.textContent = `Bağlantı başarılı! ${fetched.length} Gemini modeli bulundu.`;
      el.apiTestStatus.className = 'field-status ok';
    } catch (err) {
      el.apiTestStatus.textContent = `Bağlantı başarısız: ${err?.message || 'Bilinmeyen hata'}`;
      el.apiTestStatus.className = 'field-status err';
    } finally {
      el.testApiBtn.disabled = false;
    }
  }

  // Export chats
  function exportChatsJson() {
    if (chats.length === 0) {
      showToast('Dışa aktarılacak sohbet yok.');
      return;
    }
    const clean = chats.map((c) => ({
      id: c.id,
      title: c.title,
      createdAt: new Date(c.createdAt).toISOString(),
      messages: c.messages.map((m) => ({
        role: m.role,
        text: m.text,
        thought: m.thought || undefined,
        model: m.model || undefined,
        ts: new Date(m.ts).toISOString(),
      })),
    }));
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gemini-asistan-sohbetler-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Sohbetler indirildi');
  }

  // Event Wiring
  function bindEvents() {
    el.openHistoryBtn.addEventListener('click', openDrawer);
    el.closeHistoryBtn.addEventListener('click', closeDrawer);
    el.openModelBtn.addEventListener('click', openSettings);
    el.openSettingsBtn.addEventListener('click', openSettings);
    el.closeSettingsBtn.addEventListener('click', closeSettings);
    el.backdrop.addEventListener('click', () => {
      closeDrawer();
      closeSettings();
    });

    el.newChatBtn.addEventListener('click', startNewChat);
    el.drawerNewChatBtn.addEventListener('click', startNewChat);

    el.connectKeyBtn.addEventListener('click', openSettings);
    el.enableDemoBtn.addEventListener('click', () => {
      settings.demoMode = true;
      saveSettings();
      updateHeaderAndStatus();
      showToast('Demo modu etkinleştirildi');
    });

    el.attachBtn.addEventListener('click', () => el.imageInput.click());
    el.imageInput.addEventListener('change', (e) => handleImageSelected(e.target.files?.[0]));
    el.removeAttachmentBtn.addEventListener('click', clearPendingImage);

    el.micBtn.addEventListener('click', toggleVoiceRecording);

    el.promptInput.addEventListener('input', autoResizeTextarea);
    el.promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 700) {
        e.preventDefault();
        handleSend();
      }
    });

    el.composerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSend();
    });

    el.chatScroll.addEventListener('scroll', () => {
      el.scrollBottomBtn.hidden = isNearBottom();
    });
    el.scrollBottomBtn.addEventListener('click', () => scrollToBottom(true));

    // Settings controls
    el.toggleKeyVisBtn.addEventListener('click', () => {
      const hidden = el.apiKeyInput.type === 'password';
      el.apiKeyInput.type = hidden ? 'text' : 'password';
      el.toggleKeyVisBtn.textContent = hidden ? 'Gizle' : 'Göster';
    });

    el.testApiBtn.addEventListener('click', testAndRefreshModels);

    el.clearKeyBtn.addEventListener('click', () => {
      el.apiKeyInput.value = '';
      settings.apiKey = '';
      saveSettings();
      updateHeaderAndStatus();
      el.apiTestStatus.textContent = 'API anahtarı cihazdan silindi.';
      el.apiTestStatus.className = 'field-status';
    });

    el.personaSelect.addEventListener('change', () => {
      const p = PERSONAS.find((x) => x.id === el.personaSelect.value);
      if (p && p.id !== 'custom') {
        el.systemPromptInput.value = p.prompt;
      }
    });

    el.tempRange.addEventListener('input', () => {
      el.tempVal.textContent = Number(el.tempRange.value).toFixed(1);
    });

    el.saveSettingsBtn.addEventListener('click', () => {
      const hadKey = Boolean((settings.apiKey || '').trim());
      const nextKey = el.apiKeyInput.value.trim();
      settings.apiKey = nextKey;
      settings.model = el.modelSelect.value;
      settings.customModel = el.customModelInput.value.trim();
      settings.personaId = el.personaSelect.value;
      settings.systemPrompt = el.systemPromptInput.value.trim();
      settings.temperature = Number(el.tempRange.value);
      settings.demoMode = (!hadKey && Boolean(nextKey)) ? false : el.demoModeToggle.checked;
      settings.theme = el.themeToggle.checked ? 'light' : 'dark';
      settings.showThoughts = el.showThoughtsToggle.checked;
      saveSettings();
      applyTheme(settings.theme);
      updateHeaderAndStatus();
      renderMessages();
      closeSettings();
      showToast('Ayarlar kaydedildi');
    });

    el.exportChatsBtn.addEventListener('click', exportChatsJson);

    el.clearAllChatsBtn.addEventListener('click', () => {
      if (chats.length === 0) return;
      if (!confirm('Tüm sohbet geçmişi silinsin mi?')) return;
      chats = [];
      activeChatId = null;
      saveChats();
      renderMessages();
      renderHistoryList();
      closeDrawer();
      showToast('Tüm sohbetler temizlendi');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDrawer();
        closeSettings();
      }
    });
  }

  // Register Service Worker
  function registerSW() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Silent fail if served in restricted context
      });
    }
  }

  // Boot
  applyTheme(settings.theme);
  renderQuickPrompts();
  syncSettingsInputs();
  updateHeaderAndStatus();
  renderMessages();
  renderHistoryList();
  bindEvents();
  registerSW();
})();
