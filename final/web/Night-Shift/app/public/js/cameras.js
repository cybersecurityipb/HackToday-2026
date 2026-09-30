let opsSocket = null;
let activeNode = null;

// Maps each public camera id to its generated night-vision frame.
const CAM_IMAGES = {
  1: 'img/cameras/cam01-lobby.jpg',
  2: 'img/cameras/cam02-reception.jpg',
  3: 'img/cameras/cam03-loading.jpg',
  4: 'img/cameras/cam04-corridor.jpg',
  5: 'img/cameras/cam05-serverroom.jpg',
  6: 'img/cameras/cam06-stairwell.jpg',
};

function signalBars() {
  return `
    <span class="sig-bars" aria-hidden="true">
      <span></span><span></span><span></span><span></span>
    </span>
  `;
}

function renderCameraCards(cameras) {
  const grid = document.getElementById('camGrid');
  grid.innerHTML = cameras.map((c, idx) => {
    const camId = String(c.id).padStart(2, '0');
    const img = CAM_IMAGES[c.id] || '';
    return `
    <div class="cam-card" style="--flicker-delay:${(idx * 1.7).toFixed(1)}s">
      <span class="corner tl"></span><span class="corner tr"></span>
      <span class="corner bl"></span><span class="corner br"></span>
      <div class="cam-screen" style="background-image:url('${img}')">
        <div class="cam-sweep"></div>
        <div class="osd osd-tl">
          <span class="rec"><span class="dot"></span>REC</span>
        </div>
        <div class="osd osd-tr">
          <span class="cam-ts" data-cam-ts>--:--:--</span>
        </div>
        <div class="osd osd-bl">CAM-${camId}</div>
        <div class="osd osd-br">${signalBars()}</div>
      </div>
      <div class="cam-meta">
        <span>CAM-${camId} · ${c.location}</span>
        <span class="online" id="camStatus-${c.id}">online</span>
      </div>
    </div>
  `;
  }).join('');
}

function tickCameraTimestamps() {
  const now = new Date();
  const stamp = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);
  document.querySelectorAll('[data-cam-ts]').forEach((el) => {
    el.textContent = stamp;
  });
}

function subscribeCamera(id) {
  if (opsSocket && opsSocket.readyState === WebSocket.OPEN) {
    opsSocket.send(JSON.stringify({ type: 'camera.subscribe', camera: id }));
  }
}

function openTerminal(node) {
  activeNode = node;
  document.getElementById('termTitle').textContent = `MAINTENANCE TERMINAL — ${node}`;
  document.getElementById('termBody').textContent =
    `NODE: ${node}\nSTATUS: DEGRADED\n\nAvailable commands: status, diagnostics, restart, logs\n`;
  document.getElementById('termOverlay').classList.add('open');
  document.getElementById('termInput').focus();
}

function appendTerm(text) {
  const body = document.getElementById('termBody');
  body.textContent += `\n${text}\n`;
  body.scrollTop = body.scrollHeight;
}

function connectSocket() {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const socket = new WebSocket(`${proto}://${window.location.host}/ws`);

  socket.addEventListener('open', () => {
    // Subscribe to the standard camera wall on connect.
    for (let id = 1; id <= 6; id += 1) {
      socket.send(JSON.stringify({ type: 'camera.subscribe', camera: id }));
    }
  });

  socket.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch (e) {
      return;
    }

    if (msg.type === 'camera.frame') {
      const statusEl = document.getElementById(`camStatus-${msg.camera}`);
      if (statusEl) statusEl.textContent = msg.online ? 'online' : 'offline';
    }

    if (msg.type === 'maintenance.console') {
      openTerminal(msg.node);
    }

    if (msg.type === 'maintenance.output' && msg.node === activeNode) {
      appendTerm(msg.output);
    }
  });

  // Left on window for the operations team's own debugging tooling.
  window.opsSocket = socket;
  return socket;
}

(async () => {
  const session = await requireSession();
  if (!session) return;

  const res = await fetch('/api/cameras');
  const data = await res.json();
  renderCameraCards(data.cameras);
  tickCameraTimestamps();
  setInterval(tickCameraTimestamps, 1000);

  opsSocket = connectSocket();

  document.getElementById('termClose').addEventListener('click', () => {
    document.getElementById('termOverlay').classList.remove('open');
  });

  document.getElementById('termInput').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const val = e.target.value;
    e.target.value = '';
    if (!val) return;
    appendTerm(`> ${val}`);
    if (opsSocket && opsSocket.readyState === WebSocket.OPEN) {
      opsSocket.send(JSON.stringify({
        type: 'maintenance.command',
        node: activeNode,
        command: val,
      }));
    }
  });
})();
