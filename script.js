// ── History store ─────────────────────────────────────────
const history = [];

// ── Enter key ─────────────────────────────────────────────
document.getElementById('hostInput').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') checkHost();
});

// ── Fill input from sample button ─────────────────────────
function fill(value) {
  document.getElementById('hostInput').value = value;
  document.getElementById('hostInput').focus();
}

// ── Validate hostname or IP ───────────────────────────────
function isValidHost(host) {
  var hostname = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
  var ip       = /^(\d{1,3}\.){3}\d{1,3}$/;
  return hostname.test(host) || ip.test(host);
}

function isIP(host) {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
}

// ─────────────────────────────────────────────────────────
//  pingHost — uses Image() tag to check if host is reachable
//
//  How it works:
//  1. Load favicon from the host (browsers allow this from file://)
//  2. Real host    → server responds (even 404) → takes >80ms → ONLINE
//  3. Wrong host   → DNS fails instantly        → takes <80ms → OFFLINE
//  4. Timeout 6s   → no response at all         → OFFLINE
// ─────────────────────────────────────────────────────────
function pingHost(host) {
  return new Promise(function (resolve) {
    var TIMEOUT     = 6000;   // max wait time
    var DNS_CUTOFF  = 80;     // ms — DNS fail is near-instant, real host takes longer
    var settled     = false;

    function done(result) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = img.onerror = null;
      img.src = '';
      resolve(result);
    }

    // Hard timeout → offline
    var timer = setTimeout(function () { done(false); }, TIMEOUT);

    var img  = new Image();
    var bust = Date.now(); // cache buster

    img.onload = function () {
      // Image loaded successfully → definitely online
      done(true);
    };

    img.onerror = function () {
      // onerror fires for both DNS failure AND HTTP error (403/404)
      // DNS failure  → nearly instant  (< DNS_CUTOFF ms)
      // HTTP error   → takes time      (> DNS_CUTOFF ms) because server replied
      var elapsed = Date.now() - bust;
      done(elapsed >= DNS_CUTOFF);
    };

    // Request favicon — every real host responds to this (even with an error)
    img.src = 'https://' + host + '/favicon.ico?_=' + bust;
  });
}

// ── Main check ────────────────────────────────────────────
async function checkHost() {
  var raw  = document.getElementById('hostInput').value.trim();

  // Strip protocol if pasted as full URL
  var host = raw.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();

  if (!host) {
    showResult('checking', '⚠️', 'Please enter a hostname or IP address.', '');
    return;
  }

  if (!isValidHost(host)) {
    showResult('offline', '❌', host + ' is Offline', 'Invalid hostname or IP');
    addHistory(host, false);
    return;
  }

  // Show checking state
  showResult('checking', '🔍', 'Checking ' + host + '…', 'Sending request…');
  document.getElementById('checkBtn').disabled = true;

  var t0     = Date.now();
  var online = await pingHost(host);
  var ms     = Date.now() - t0;

  document.getElementById('checkBtn').disabled = false;

  if (online) {
    showResult('online',  '✅', host + ' is Online',  'Response time: ' + ms + ' ms');
  } else {
    showResult('offline', '❌', host + ' is Offline', 'No response received');
  }

  addHistory(host, online);
}

// ── Show result card ──────────────────────────────────────
function showResult(type, icon, msg, time) {
  var card = document.getElementById('resultCard');
  card.className = 'result-card ' + type;
  card.classList.remove('hidden');
  document.getElementById('resultIcon').textContent = icon;
  document.getElementById('resultMsg').textContent  = msg;
  document.getElementById('resultTime').textContent = time;
}

// ── History ───────────────────────────────────────────────
function addHistory(host, online) {
  history.unshift({
    host:   host,
    online: online,
    time:   new Date().toLocaleTimeString(),
  });

  if (history.length > 10) history.pop();
  renderHistory();
}

function renderHistory() {
  var card = document.getElementById('historyCard');
  var list = document.getElementById('historyList');

  if (history.length === 0) {
    card.classList.add('hidden');
    return;
  }

  card.classList.remove('hidden');
  list.innerHTML = '';

  history.forEach(function (entry) {
    var li = document.createElement('li');
    li.className = 'h-item';
    li.title     = 'Click to re-check';
    li.onclick   = function () {
      document.getElementById('hostInput').value = entry.host;
      checkHost();
    };
    li.innerHTML =
      '<span class="h-host">' + escapeHtml(entry.host) + '</span>' +
      '<span class="h-right">' +
        '<span class="h-time">' + entry.time + '</span>' +
        '<span class="badge ' + (entry.online ? 'online' : 'offline') + '">' +
          (entry.online ? 'Online' : 'Offline') +
        '</span>' +
      '</span>';
    list.appendChild(li);
  });
}

function clearHistory() {
  history.length = 0;
  renderHistory();
  document.getElementById('resultCard').classList.add('hidden');
}

// ── XSS guard ─────────────────────────────────────────────
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
