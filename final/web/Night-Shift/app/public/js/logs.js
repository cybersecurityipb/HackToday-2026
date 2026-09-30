(async () => {
  const session = await requireSession();
  if (!session) return;

  const res = await fetch('/api/logs');
  const data = await res.json();

  const body = document.getElementById('logBody');
  body.innerHTML = data.logs.map((l) => `
    <tr>
      <td class="time">${l.time}</td>
      <td>${l.line}</td>
    </tr>
  `).join('');
})();
