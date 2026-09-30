async function requireSession() {
  try {
    const res = await fetch('/api/session');
    if (!res.ok) {
      window.location.href = '/index.html';
      return null;
    }
    return await res.json();
  } catch (e) {
    window.location.href = '/index.html';
    return null;
  }
}

function startClock() {
  const el = document.getElementById('sysTime');
  if (!el) return;
  const tick = () => {
    const d = new Date();
    el.textContent = d.toTimeString().slice(0, 8);
  };
  tick();
  setInterval(tick, 1000);
}

document.addEventListener('DOMContentLoaded', () => {
  startClock();
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      await fetch('/api/logout', { method: 'POST' });
      window.location.href = '/index.html';
    });
  }
});
