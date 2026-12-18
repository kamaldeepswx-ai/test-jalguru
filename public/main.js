/*!
 * Ask JalGuru chat widget - Superweld Eco-Solutions
 * Embed:
 *   <div id="chat-bot" data-jalguru-origin="https://YOUR-APP.vercel.app"></div>
 *   <link rel="stylesheet" href="https://YOUR-APP.vercel.app/jalguru.css">
 *   <script defer src="https://YOUR-APP.vercel.app/main.js"></script>
 *
 * Optional attributes on #chat-bot:
 *   data-jalguru-image   : custom sage image URL (default: <origin>/jalguru-hero.webp)
 *   data-jalguru-title   : panel title (default: JalGuru)
 *   data-jalguru-anchor  : (optional) CSS selector of the section to pin the sage inside.
 *                          If omitted, the sage pins itself inside the section that CONTAINS the #chat-bot div
 *                          (so paste the snippet into the hero section and it stays there).
 *   data-jalguru-mode    : "float" forces the old floating bottom-right launcher.
 *   data-jalguru-right / data-jalguru-top / data-jalguru-bottom : position inside the anchor (e.g. "1.5%", "20%")
 *
 * Buttons/links whose text is "Ask JalGuru" open the chat automatically (also class "jalguru-open" or href="#jalguru").
 */
(function () {
  'use strict';

  if (window.__jalguruLoaded) return;
  window.__jalguruLoaded = true;

  /* ---------- Config ---------- */
  var script = document.currentScript;
  var host = document.getElementById('chat-bot');

  var scriptOrigin = '';
  try { scriptOrigin = new URL(script.src).origin; } catch (e) {}

  var ORIGIN = ((host && host.getAttribute('data-jalguru-origin')) || scriptOrigin || '').replace(/\/+$/, '');
  var IMAGE = (host && host.getAttribute('data-jalguru-image')) || (ORIGIN + '/jalguru-hero.webp');
  var TITLE = (host && host.getAttribute('data-jalguru-title')) || 'JalGuru';
  var API = ORIGIN + '/api/chat';
  var STORE_KEY = 'jalguru_chat_v1';
  var ANCHOR = host && host.getAttribute('data-jalguru-anchor');
  var FORCE_FLOAT = !!host && host.getAttribute('data-jalguru-mode') === 'float';
  var ANCHOR_EL = null;
  var POS = {
    right: host && host.getAttribute('data-jalguru-right'),
    top: host && host.getAttribute('data-jalguru-top'),
    bottom: host && host.getAttribute('data-jalguru-bottom')
  };

  var GREETING = 'Namaste! I am JalGuru, your wastewater treatment guide. Ask me about ETPs, STPs, high BOD/COD, odour control or Superweld bioculture products.';
  var FALLBACK = 'Sorry, I could not reach JalGuru right now. Please try again, or call +91-9818588486 or use the Contact us page.';
  var CHIPS = [
    'Which product helps with high BOD / COD?',
    'How do you control odour in an STP?',
    'Products for my industry',
    'How can I contact Superweld?'
  ];

  /* ---------- State ---------- */
  var messages = loadMessages();
  var busy = false;

  function loadMessages() {
    try {
      var raw = sessionStorage.getItem(STORE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(-30) : [];
    } catch (e) { return []; }
  }
  function saveMessages() {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(messages.slice(-30))); } catch (e) {}
  }

  /* ---------- Safe text formatting ---------- */
  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function format(text) {
    var s = esc(text);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    var out = [], inList = false;
    s.split('\n').forEach(function (line) {
      var m = line.match(/^\s*[-*\u2022]\s+(.*)$/);
      if (m) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push('<li>' + m[1] + '</li>');
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        if (line.trim()) out.push('<p>' + line + '</p>');
      }
    });
    if (inList) out.push('</ul>');
    return out.join('');
  }

  /* ---------- Build DOM ---------- */
  var root = document.createElement('div');
  root.id = 'jalguru-root';
  root.innerHTML =
    '<section class="jg-panel" role="dialog" aria-label="Ask JalGuru" aria-hidden="true">' +
      '<header class="jg-head">' +
        '<img class="jg-avatar" alt="" />' +
        '<div class="jg-titles"><strong class="jg-title"></strong><span>Superweld wastewater assistant</span></div>' +
        '<button class="jg-close" type="button" aria-label="Close chat">&times;</button>' +
      '</header>' +
      '<div class="jg-body" aria-live="polite"></div>' +
      '<div class="jg-chips"></div>' +
      '<form class="jg-form" autocomplete="off">' +
        '<input class="jg-input" type="text" maxlength="500" placeholder="Ask about ETP, STP, BOD, COD, odour..." aria-label="Your message" />' +
        '<button class="jg-send" type="submit" aria-label="Send message">' +
          '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6l-.01 6.5L15 12 3.39 13.9z"/></svg>' +
        '</button>' +
      '</form>' +
      '<div class="jg-foot">AI assistant &middot; can make mistakes &middot; Superweld Eco-Solutions</div>' +
    '</section>' +
    '<button class="jg-launcher" type="button" aria-label="Ask JalGuru" aria-expanded="false">' +
      '<img class="jg-sage" alt="JalGuru" />' +
      '<span class="jg-pill">Ask JalGuru &rarr;</span>' +
    '</button>';

  function $(sel) { return root.querySelector(sel); }

  var panel = $('.jg-panel');
  var body = $('.jg-body');
  var chipsBox = $('.jg-chips');
  var form = $('.jg-form');
  var input = $('.jg-input');
  var sendBtn = $('.jg-send');
  var launcher = $('.jg-launcher');
  var closeBtn = $('.jg-close');

  $('.jg-sage').src = IMAGE;
  $('.jg-avatar').src = IMAGE;
  $('.jg-title').textContent = TITLE;

  /* ---------- Rendering ---------- */
  function scrollDown() { body.scrollTop = body.scrollHeight; }

  function addBubble(role, text, isError) {
    var el = document.createElement('div');
    el.className = 'jg-msg ' + (role === 'user' ? 'jg-user' : 'jg-bot') + (isError ? ' jg-error' : '');
    if (role === 'user') el.textContent = text;
    else el.innerHTML = format(text);
    body.appendChild(el);
    scrollDown();
    return el;
  }

  function showTyping() {
    var el = document.createElement('div');
    el.className = 'jg-msg jg-bot jg-typing';
    el.setAttribute('aria-label', 'JalGuru is typing');
    el.innerHTML = '<span></span><span></span><span></span>';
    body.appendChild(el);
    scrollDown();
    return el;
  }

  function renderChips() {
    chipsBox.innerHTML = '';
    CHIPS.forEach(function (label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'jg-chip';
      b.textContent = label;
      b.addEventListener('click', function () { send(label); });
      chipsBox.appendChild(b);
    });
  }

  function renderHistory() {
    body.innerHTML = '';
    addBubble('bot', GREETING);
    messages.forEach(function (m) { addBubble(m.role, m.content); });
    if (messages.length) chipsBox.style.display = 'none';
    else renderChips();
  }

  /* ---------- Open / close ---------- */
  function open() {
    root.classList.add('jg-open');
    panel.setAttribute('aria-hidden', 'false');
    launcher.setAttribute('aria-expanded', 'true');
    setTimeout(function () { input.focus(); scrollDown(); }, 250);
  }
  function close() {
    root.classList.remove('jg-open');
    panel.setAttribute('aria-hidden', 'true');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  }
  function toggle() { root.classList.contains('jg-open') ? close() : open(); }

  /* ---------- Sending ---------- */
  function setBusy(v) {
    busy = v;
    input.disabled = v;
    sendBtn.disabled = v;
  }

  function send(text) {
    text = (text || '').trim();
    if (!text || busy) return;

    chipsBox.style.display = 'none';
    messages.push({ role: 'user', content: text });
    addBubble('user', text);
    saveMessages();
    input.value = '';
    setBusy(true);

    var typing = showTyping();
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
    var reply = '';
    var failed = false;

    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: messages.slice(-12) }),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        if (!d || !d.reply) throw new Error('Empty reply');
        reply = d.reply;
      })
      .catch(function () {
        failed = true;
        reply = FALLBACK;
      })
      .then(function () {
        clearTimeout(timer);
        if (typing.parentNode) typing.parentNode.removeChild(typing);
        addBubble('bot', reply, failed);
        if (!failed) messages.push({ role: 'assistant', content: reply });
        saveMessages();
        setBusy(false);
        input.focus();
      });
  }

  /* ---------- Events ---------- */
  launcher.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  form.addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root.classList.contains('jg-open')) close();
  });
  window.addEventListener('jalguru:open', open);

  // Any existing "Ask JalGuru" button on the site can open the chat
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest
      ? e.target.closest('.jalguru-open, [data-jalguru-open], a[href="#jalguru"], a[href="#ask-jalguru"]')
      : null;
    if (!t && e.target && e.target.closest) {
      var c = e.target.closest('a, button');
      var label = c ? (c.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (c && label.length < 30 && !c.closest('#jalguru-root, #jalguru-slot') && /^ask\s*jal\s*guru/i.test(label)) t = c;
    }
    if (t) { e.preventDefault(); open(); }
  });

  /* ---------- Public API ---------- */
  window.JalGuru = { open: open, close: close, toggle: toggle, send: send };

  /* ---------- Pin the sage inside a page section (anchor mode) ---------- */
  var slot = null;
  var useAnchor = false;

  // Finds the page section that contains the #chat-bot div (works with Elementor, Gutenberg, Divi, WPBakery...)
  function autoAnchor() {
    if (!host || !host.closest) return null;
    var sels = ['.elementor-top-section', '.e-con.e-parent', '.et_pb_section', '.vc_row', '.fl-row',
                '.wp-block-cover', '.wp-block-group.alignfull', 'section'];
    for (var i = 0; i < sels.length; i++) {
      var el = host.closest(sels[i]);
      if (el && el !== document.body && el !== document.documentElement) return el;
    }
    return null;
  }

  function placeLauncher() {
    if (!useAnchor) return;
    if (slot && slot.parentNode) return;
    var target = ANCHOR_EL;
    if (!target && ANCHOR) { try { target = document.querySelector(ANCHOR); } catch (e) {} }
    if (!target) { launcher.style.display = 'none'; return; }
    if (window.getComputedStyle(target).position === 'static') target.style.position = 'relative';
    slot = document.createElement('div');
    slot.id = 'jalguru-slot';
    if (POS.right) slot.style.right = POS.right;
    if (POS.top) slot.style.top = POS.top;
    if (POS.bottom) { slot.style.bottom = POS.bottom; if (!POS.top) slot.style.top = 'auto'; }
    slot.appendChild(launcher);
    target.appendChild(slot);
    launcher.style.display = '';
  }

  /* ---------- Mount ---------- */
  function mount() {
    renderHistory();
    document.body.appendChild(root);
    if (!FORCE_FLOAT) {
      ANCHOR_EL = ANCHOR ? null : autoAnchor();
      useAnchor = !!(ANCHOR || ANCHOR_EL);
    }
    if (useAnchor) {
      placeLauncher();
      window.addEventListener('load', placeLauncher);
      setTimeout(placeLauncher, 800);
      setTimeout(placeLauncher, 2500);
    }
  }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
})();
