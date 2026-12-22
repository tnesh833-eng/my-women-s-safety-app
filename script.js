'use strict';

const $ = (id) => document.getElementById(id);
const setStatus = (id, msg) => { const el = $(id); if (el) el.textContent = msg; };
const STORAGE = 'empowerher.contacts.v2';

let contacts = [];
let locationLink = '';
let locationTime = '';
let locationVersion = 0;
let deadline = null;
let journeyExpired = false;
let audio = null;
let oscillator = null;
let gain = null;
let alarmBusy = false;

function connection() {
  setStatus('network-status', navigator.onLine ? 'Online • device tools ready' : 'Offline • some links unavailable');
}
window.addEventListener('online', connection);
window.addEventListener('offline', connection);
connection();

/* Mobile menu */
const menuToggle = $('menu-toggle');
const mainNav = $('main-nav');
if (menuToggle && mainNav) {
  menuToggle.addEventListener('click', () => {
    const open = mainNav.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  mainNav.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      mainNav.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'Open menu');
    });
  });
  document.addEventListener('click', (e) => {
    if (!mainNav.classList.contains('is-open')) return;
    if (mainNav.contains(e.target) || menuToggle.contains(e.target)) return;
    mainNav.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open menu');
  });
}

/* Alarm */
async function stopAlarm() {
  if (oscillator) { try { oscillator.stop(); } catch {} oscillator.disconnect(); oscillator = null; }
  if (gain) { gain.disconnect(); gain = null; }
  if (audio) { try { await audio.close(); } catch {} audio = null; }
  const btn = $('alarm');
  if (btn) { btn.setAttribute('aria-pressed', 'false'); btn.textContent = 'Start alarm'; }
  setStatus('alarm-status', 'Alarm off.');
}

const alarmBtn = $('alarm');
if (alarmBtn) {
  alarmBtn.addEventListener('click', async () => {
    if (alarmBusy) return;
    alarmBusy = true;
    alarmBtn.disabled = true;
    try {
      if (oscillator) { await stopAlarm(); return; }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error('unsupported');
      audio = new AudioCtx();
      await audio.resume();
      if (audio.state !== 'running') throw new Error('not running');
      oscillator = audio.createOscillator();
      gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = 750;
      gain.gain.value = 0.16;
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      alarmBtn.setAttribute('aria-pressed', 'true');
      alarmBtn.textContent = 'Stop alarm';
      setStatus('alarm-status', 'Sound playing locally. Check your device volume. This does not notify anyone.');
    } catch {
      await stopAlarm();
      setStatus('alarm-status', 'Sound unavailable on this device or browser.');
    } finally {
      alarmBusy = false;
      alarmBtn.disabled = false;
    }
  });
}
window.addEventListener('pagehide', () => { void stopAlarm(); });

/* Location */
const locateBtn = $('locate');
if (locateBtn) {
  locateBtn.addEventListener('click', () => {
    const version = ++locationVersion;
    locationLink = '';
    locationTime = '';
    const actions = $('location-actions');
    if (actions) actions.hidden = true;
    renderContacts();

    if (!navigator.geolocation || !window.isSecureContext) {
      setStatus('location-status', 'Location requires a supported browser and a secure connection (HTTPS or localhost).');
      return;
    }

    locateBtn.disabled = true;
    setStatus('location-status', 'Waiting for your location permission and GPS…');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (version !== locationVersion) return;
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        locationTime = new Date(pos.timestamp).toLocaleString();
        locationLink = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lat.toFixed(5) + ',' + lon.toFixed(5));
        const mapLink = $('map-link');
        if (mapLink) mapLink.href = locationLink;
        if (actions) actions.hidden = false;
        locateBtn.disabled = false;
        setStatus('location-status', 'Location captured at ' + locationTime + ' (approx. ±' + Math.round(pos.coords.accuracy) + ' m). Not shared yet.');
        renderContacts();
      },
      (err) => {
        if (version !== locationVersion) return;
        locateBtn.disabled = false;
        if (err.code === 1) setStatus('location-status', 'Location permission denied. You can allow location access in your browser settings.');
        else if (err.code === 3) setStatus('location-status', 'Location timed out. Please try again in a safe place with a better signal.');
        else setStatus('location-status', 'Location unavailable. Check your device settings and try again.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

const clearLocationBtn = $('clear-location');
if (clearLocationBtn) {
  clearLocationBtn.addEventListener('click', () => {
    locationVersion++;
    locationLink = '';
    locationTime = '';
    const mapLink = $('map-link');
    if (mapLink) mapLink.removeAttribute('href');
    const locate = $('locate');
    if (locate) locate.disabled = false;
    const actions = $('location-actions');
    if (actions) actions.hidden = true;
    setStatus('location-status', 'Location cleared. Previously shared links cannot be recalled.');
    renderContacts();
  });
}

const copyLocationBtn = $('copy-location');
if (copyLocationBtn) {
  copyLocationBtn.addEventListener('click', async () => {
    try {
      if (!locationLink) throw new Error('no location');
      await navigator.clipboard.writeText(locationLink);
      setStatus('location-status', 'Map link copied. Paste it only to someone you trust.');
    } catch {
      setStatus('location-status', 'Copy unavailable. Open the map link and share it manually.');
    }
  });
}

const shareLocationBtn = $('share-location');
if (shareLocationBtn) {
  shareLocationBtn.addEventListener('click', async () => {
    if (!locationLink) return;
    if (!navigator.share) { if (copyLocationBtn) copyLocationBtn.click(); return; }
    try {
      await navigator.share({ title: 'My location', text: 'My location (captured ' + locationTime + ')', url: locationLink });
      setStatus('location-status', 'Share dialog completed. Delivery is not verified by this website.');
    } catch (err) {
      setStatus('location-status', err && err.name === 'AbortError' ? 'Sharing cancelled.' : 'Sharing unavailable. Try copying the link instead.');
    }
  });
}

/* Trusted contacts */
function isPhone(v) { return /^\+?[0-9]{7,15}$/.test(v); }
function normalizePhone(v) { return v.replace(/[\s()-]/g, ''); }

function saveContacts() {
  try {
    if ($('remember') && $('remember').checked) localStorage.setItem(STORAGE, JSON.stringify(contacts));
    else localStorage.removeItem(STORAGE);
    return true;
  } catch {
    const remember = $('remember');
    if (remember) remember.checked = false;
    setStatus('contact-status', 'Device storage could not be updated. Contacts may not persist.');
    return false;
  }
}

function smsHref(phone) {
  const message = 'I need help. Please contact me as soon as you can.' + (locationLink ? ' My location (captured ' + locationTime + '): ' + locationLink : '');
  const sep = /iPhone|iPad|iPod/.test(navigator.userAgent) ? '&' : '?';
  return 'sms:' + phone + sep + 'body=' + encodeURIComponent(message);
}

function renderContacts() {
  const list = $('contact-list');
  if (!list) return;
  list.replaceChildren();

  if (!contacts.length) {
    const li = document.createElement('li');
    li.className = 'empty-contacts';
    li.textContent = 'No trusted contacts added yet. Add someone you trust for quick access.';
    list.append(li);
    return;
  }

  contacts.forEach((c, i) => {
    const li = document.createElement('li');

    const meta = document.createElement('div');
    meta.className = 'contact-meta';
    const name = document.createElement('span');
    name.className = 'contact-name';
    name.textContent = c.name;
    const phone = document.createElement('span');
    phone.className = 'contact-phone';
    phone.textContent = c.phone;
    meta.append(name, phone);

    const actions = document.createElement('div');
    actions.className = 'contact-actions';

    const call = document.createElement('a');
    call.href = 'tel:' + c.phone;
    call.className = 'btn btn-secondary btn-sm';
    call.textContent = 'Call';
    call.setAttribute('aria-label', 'Call ' + c.name);

    const sms = document.createElement('a');
    sms.href = smsHref(c.phone);
    sms.className = 'btn btn-secondary btn-sm';
    sms.textContent = 'SOS draft';
    sms.setAttribute('aria-label', 'Open SOS message draft for ' + c.name);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn btn-ghost btn-sm';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', 'Remove ' + c.name);
    remove.addEventListener('click', () => {
      contacts.splice(i, 1);
      if (saveContacts()) setStatus('contact-status', 'Contact removed.');
      renderContacts();
    });

    actions.append(call, sms, remove);
    li.append(meta, actions);
    list.append(li);
  });
}

try {
  const raw = localStorage.getItem(STORAGE);
  if (raw) {
    const data = JSON.parse(raw);
    if (Array.isArray(data)) {
      contacts = data
        .filter((c) => c && typeof c.name === 'string' && typeof c.phone === 'string' && isPhone(c.phone))
        .slice(0, 20);
      if (contacts.length) {
        const remember = $('remember');
        if (remember) remember.checked = true;
      }
    }
  }
} catch {
  setStatus('contact-status', 'Saved contacts could not be loaded.');
}
renderContacts();

const rememberEl = $('remember');
if (rememberEl) {
  rememberEl.addEventListener('change', () => {
    if (saveContacts()) setStatus('contact-status', rememberEl.checked ? 'Contacts will be saved on this device.' : 'Contacts will not persist after closing or reloading this page.');
  });
}

const contactForm = $('contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = ($('contact-name').value || '').trim();
    const phone = normalizePhone($('contact-phone').value || '');

    if (!name || !isPhone(phone)) {
      setStatus('contact-status', 'Enter a name and a valid phone number (7–15 digits, optional +).');
      return;
    }
    if (contacts.length >= 20) {
      setStatus('contact-status', 'Maximum 20 contacts reached. Remove one to add another.');
      return;
    }
    if (contacts.some((c) => c.phone === phone)) {
      setStatus('contact-status', 'This number is already saved.');
      return;
    }

    contacts.push({ name, phone });
    if (saveContacts()) setStatus('contact-status', 'Contact added.');
    contactForm.reset();
    renderContacts();
  });
}

const clearContactsBtn = $('clear-contacts');
if (clearContactsBtn) {
  clearContactsBtn.addEventListener('click', () => {
    if (contacts.length && !confirm('Clear all contacts from this page and this device?')) return;
    contacts = [];
    const remember = $('remember');
    if (remember) remember.checked = false;
    if (saveContacts()) setStatus('contact-status', 'Contacts cleared.');
    renderContacts();
  });
}

/* Journey reminder */
function updateTimer() {
  if (deadline === null) return;
  const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  const timerEl = $('timer');
  if (timerEl) timerEl.textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  if (seconds === 0 && !journeyExpired) {
    journeyExpired = true;
    setStatus('journey-status', 'Check-in time has passed. Contact a trusted person if needed. No alert was sent.');
  }
}

function finishJourney(message) {
  deadline = null;
  journeyExpired = false;
  const timerEl = $('timer');
  if (timerEl) timerEl.textContent = '—:—';
  const checkIn = $('check-in');
  const cancel = $('cancel-journey');
  if (checkIn) checkIn.disabled = true;
  if (cancel) cancel.disabled = true;
  setStatus('journey-status', message);
}

const journeyForm = $('journey-form');
if (journeyForm) {
  journeyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    deadline = Date.now() + Number($('journey-minutes').value) * 60000;
    journeyExpired = false;
    const checkIn = $('check-in');
    const cancel = $('cancel-journey');
    if (checkIn) checkIn.disabled = false;
    if (cancel) cancel.disabled = false;
    setStatus('journey-status', 'Reminder active while this page stays open. No background alert will be sent.');
    updateTimer();
  });
}

const checkInBtn = $('check-in');
if (checkInBtn) checkInBtn.addEventListener('click', () => finishJourney('Checked in locally. No message was sent.'));

const cancelJourneyBtn = $('cancel-journey');
if (cancelJourneyBtn) cancelJourneyBtn.addEventListener('click', () => finishJourney('Reminder cancelled.'));

setInterval(updateTimer, 500);
document.addEventListener('visibilitychange', updateTimer);

/* Service worker */
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => setStatus('offline-status', 'Offline app shell is available. External maps, calls, and messages still depend on your device and connection.'))
    .catch(() => setStatus('offline-status', 'Offline installation is not available in this browser context.'));
}

/* AI Safety Assistant */
function appendChatMessage(type, label, text) {
  const chat = $('assistantChat');
  if (!chat) return;
  const wrap = document.createElement('div');
  wrap.className = 'chat-message chat-message-' + type;
  const labelEl = document.createElement('div');
  labelEl.className = 'chat-label';
  labelEl.textContent = label;
  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble';
  bubble.textContent = text;
  wrap.append(labelEl, bubble);
  chat.appendChild(wrap);
  chat.scrollTop = chat.scrollHeight;
}

async function handleAssistantSubmit(event) {
  event.preventDefault();
  const input = $('assistantInput');
  const status = $('assistantStatus');
  const sendBtn = $('assistantSendBtn');
  const message = ((input && input.value) || '').trim();

  if (!message) {
    if (status) { status.className = 'status-line assistant-status is-error'; status.textContent = 'Please enter a message before sending.'; }
    return;
  }

  appendChatMessage('user', 'You', message);
  if (input) { input.value = ''; input.focus(); }
  if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = 'Sending…'; }
  if (status) { status.className = 'status-line assistant-status is-loading'; status.textContent = 'Getting a response from the safety assistant…'; }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
      signal: controller.signal
    });

    let data = null;
    try { data = await response.json(); } catch { data = null; }

    if (!response.ok) {
      const errMsg = (data && (data.error || data.message))
        ? (data.error || data.message)
        : ('The assistant could not respond (HTTP ' + response.status + '). Please try again.');
      appendChatMessage('error', 'Assistant', errMsg);
      if (status) { status.className = 'status-line assistant-status is-error'; status.textContent = errMsg; }
      return;
    }

    const reply = data && typeof data.reply === 'string' ? data.reply.trim() : '';
    if (!reply) {
      const emptyMsg = 'The assistant returned an empty response. Please try again.';
      appendChatMessage('error', 'Assistant', emptyMsg);
      if (status) { status.className = 'status-line assistant-status is-error'; status.textContent = emptyMsg; }
      return;
    }

    appendChatMessage('assistant', 'EmpowerHer Assistant', reply);
    if (status) {
      const modelNote = data && data.model ? ' (model: ' + data.model + ')' : '';
      status.className = 'status-line assistant-status is-ready';
      status.textContent = 'Response received.' + modelNote;
    }
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    const netMsg = isTimeout
      ? 'The request took too long. Please try again.'
      : 'Could not reach the AI assistant. The server endpoint (/api/gemini) must be available (for example on Vercel) and GEMINI_API_KEY must be configured. Please try again.';
    appendChatMessage('error', 'Assistant', netMsg);
    if (status) { status.className = 'status-line assistant-status is-error'; status.textContent = netMsg; }
  } finally {
    clearTimeout(timeout);
    if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Send'; }
  }
}

const assistantForm = $('assistantForm');
if (assistantForm) assistantForm.addEventListener('submit', handleAssistantSubmit);

/* Suggestion chips */
document.querySelectorAll('[data-suggestion]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = $('assistantInput');
    if (!input) return;
    input.value = btn.getAttribute('data-suggestion') || '';
    input.focus();
    if (assistantForm && typeof assistantForm.requestSubmit === 'function') {
      assistantForm.requestSubmit();
    } else if (assistantForm) {
      assistantForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  });
});
