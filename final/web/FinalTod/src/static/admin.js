(function () {
  var box = document.getElementById("admin-stats");
  if (!box) return;

  function load() {
    fetch("/admin/stats", { credentials: "same-origin" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        box.classList.remove("stats-loading");
        box.textContent = JSON.stringify(data, null, 2);
      })
      .catch(function () {
        setTimeout(load, 1500);
      });
  }

  load();
})();
