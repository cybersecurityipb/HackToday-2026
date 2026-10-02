const SIZE = 16;
let startTime = null;
let timerInterval = null;
let gameOver = false;
let flagsUsed = 0;

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const timerEl = document.getElementById("timer");
const flagCountEl = document.getElementById("flag-count");
const seedForm = document.getElementById("seed-form");
const gameArea = document.getElementById("game-area");
const seedInput = document.getElementById("seed-input");
const playBtn = document.getElementById("play-btn");
const retryBtn = document.getElementById("retry-btn");
const winPanel = document.getElementById("win-panel");

playBtn.onclick = async () => {
    const seed = seedInput.value.trim();
    if (!seed) return setStatus("⚠️ Seed required");

    try {
        const resp = await fetch("/api/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ seed }),
        });
        const data = await resp.json();
        if (data.error) return setStatus("⚠️ " + data.error);

        document.getElementById("mine-count").textContent = data.mines;
        startGame();
    } catch (e) {
        setStatus("⚠️ Server unreachable");
    }
};

retryBtn.onclick = () => {
    location.reload();
};

function startGame() {
    seedForm.style.display = "none";
    gameArea.style.display = "block";
    gameOver = false;
    flagsUsed = 0;
    flagCountEl.textContent = "0";
    winPanel.style.display = "none";
    retryBtn.style.display = "none";
    startTime = Date.now();
    setStatus("");

    boardEl.innerHTML = "";
    boardEl.style.gridTemplateColumns = `repeat(${SIZE}, 26px)`;

    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const cell = document.createElement("div");
            cell.className = "cell";
            cell.onclick = () => reveal(r, c);
            cell.oncontextmenu = (e) => { e.preventDefault(); flag(r, c); };
            boardEl.appendChild(cell);
        }
    }

    clearInterval(timerInterval);
    timerInterval = setInterval(updateTimer, 250);
}

function cellEl(r, c) {
    return boardEl.children[r * SIZE + c];
}

function setStatus(msg) {
    statusEl.textContent = msg;
}

async function reveal(r, c) {
    if (gameOver) return;
    const el = cellEl(r, c);
    if (el.classList.contains("revealed") || el.classList.contains("flagged")) return;

    const resp = await fetch("/api/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ row: r, col: c }),
    });
    const data = await resp.json();

    if (data.status === "game_over") {
        gameOver = true;
        el.classList.add("mine");
        el.textContent = "💣";
        setStatus("💥 BOOM — retry?");
        retryBtn.style.display = "inline-block";
        clearInterval(timerInterval);
        return;
    }

    if (data.status === "safe") {
        for (const cell of data.cells) {
            const e = cellEl(cell.r, cell.c);
            e.classList.add("revealed");
            e.classList.remove("flagged");
            if (cell.v > 0) {
                e.textContent = cell.v;
                e.classList.add(`n${cell.v}`);
            }
        }

        if (data.won) {
            gameOver = true;
            clearInterval(timerInterval);
            setStatus("✨ " + (data.message || "Board cleared."));
            winPanel.style.display = "block";
            console.log("%cMinefields remember when you found the mines.",
                        "color:#a78bfa;font-style:italic;font-size:14px;");
            console.log("%cGET /api/log · GET /api/extract", "color:#22d3ee;font-size:11px;");
        }
    }
}

async function flag(r, c) {
    if (gameOver) return;
    const el = cellEl(r, c);
    if (el.classList.contains("revealed")) return;

    const resp = await fetch("/api/flag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ row: r, col: c }),
    });
    const data = await resp.json();
    if (data.status === "ok") {
        el.classList.toggle("flagged", data.flagged);
        el.textContent = data.flagged ? "🚩" : "";
        flagsUsed += data.flagged ? 1 : -1;
        flagCountEl.textContent = flagsUsed;
    }
}

function updateTimer() {
    if (!startTime || gameOver) return;
    const s = Math.floor((Date.now() - startTime) / 1000);
    timerEl.textContent =
        String(Math.floor(s / 60)).padStart(2, "0") + ":" +
        String(s % 60).padStart(2, "0");
}
