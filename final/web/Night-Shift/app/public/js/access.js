(async () => {
  const session = await requireSession();
  if (!session) return;

  const res = await fetch('/api/access');
  const data = await res.json();

  const grid = document.getElementById('doorGrid');
  grid.innerHTML = data.doors.map((d) => `
    <div class="stat">
      <span>${d.name}</span>
      <span class="badge ${d.status.toLowerCase()}">${d.status}</span>
    </div>
  `).join('');
})();
