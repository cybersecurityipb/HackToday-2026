(async () => {
  const session = await requireSession();
  if (!session) return;

  const res = await fetch('/api/control');
  const data = await res.json();

  document.getElementById('buildingName').textContent = `${data.name} — SYSTEM STATUS`;

  const statsEl = document.getElementById('systemStats');
  statsEl.innerHTML = Object.entries(data.systems)
    .map(([k, v]) => `
      <div class="stat">
        <span>${k}</span>
        <span class="val online">${v}</span>
      </div>
    `).join('');

  const mapEl = document.getElementById('floorMap');
  mapEl.innerHTML = data.floors.map((f) => `
    <div class="floor-title">FLOOR ${f.floor}</div>
    <div class="room-list">
      ${f.rooms.map((r) => `
        <div class="room">
          <span>${r.name}</span>
          <span class="badge ${r.status.toLowerCase()}">${r.status}</span>
        </div>
      `).join('')}
    </div>
  `).join('');

  const activityEl = document.getElementById('activityList');
  activityEl.innerHTML = data.recentActivity.map((a) => `
    <div><span class="t">${a.time}</span>${a.event}</div>
  `).join('');
})();
