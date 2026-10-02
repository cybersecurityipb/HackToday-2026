import os
import secrets
import threading
import time
import uuid
from collections import OrderedDict

from flask import Flask, request, jsonify, render_template, session

from game import Game, CHARSET, MINES, SIZE, get_charset

app = Flask(__name__)
secret_key = os.environ.get("SECRET_KEY")
if not secret_key:
    if os.environ.get("REQUIRE_SECRET_KEY") == "1":
        raise RuntimeError("SECRET_KEY must be set when REQUIRE_SECRET_KEY=1")
    secret_key = secrets.token_urlsafe(32)

app.config.update(
    SECRET_KEY=secret_key,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("SESSION_COOKIE_SECURE", "false").lower() == "true",
)

GAME_TTL_SECONDS = int(os.environ.get("GAME_TTL_SECONDS", "3600"))
MAX_ACTIVE_GAMES = int(os.environ.get("MAX_ACTIVE_GAMES", "2000"))
START_WINDOW_SECONDS = int(os.environ.get("START_WINDOW_SECONDS", "1800"))
MAX_STARTS_PER_WINDOW = int(os.environ.get("MAX_STARTS_PER_WINDOW", "12"))

GAMES = OrderedDict()
GAMES_LOCK = threading.RLock()


def _cleanup_games(now):
    expired = [
        game_id
        for game_id, record in GAMES.items()
        if now - record["last_seen"] > GAME_TTL_SECONDS
    ]
    for game_id in expired:
        GAMES.pop(game_id, None)
    while len(GAMES) >= MAX_ACTIVE_GAMES:
        GAMES.popitem(last=False)


def _current_game():
    game_id = session.get("game_id")
    if not game_id:
        return None

    now = time.monotonic()
    with GAMES_LOCK:
        _cleanup_games(now)
        record = GAMES.get(game_id)
        if not record:
            session.pop("game_id", None)
            return None
        record["last_seen"] = now
        GAMES.move_to_end(game_id)
        return record["game"]


def _start_allowed():
    now = time.time()
    attempts = session.get("start_attempts", [])
    attempts = [attempt for attempt in attempts if now - attempt < START_WINDOW_SECONDS]
    if len(attempts) >= MAX_STARTS_PER_WINDOW:
        session["start_attempts"] = attempts
        return False
    attempts.append(now)
    session["start_attempts"] = attempts
    return True


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/start", methods=["POST"])
def start():
    data = request.get_json(silent=True) or {}
    seed = str(data.get("seed", "")).strip()
    if not seed:
        return jsonify({"error": "seed required"}), 400
    if len(seed) > 128:
        return jsonify({"error": "seed too long"}), 400
    if not _start_allowed():
        return jsonify({"error": "attempt limit reached; try again later"}), 429

    game_id = str(uuid.uuid4())
    game = Game(seed)
    game.start()
    previous_game_id = session.get("game_id")
    now = time.monotonic()
    with GAMES_LOCK:
        _cleanup_games(now)
        if previous_game_id:
            GAMES.pop(previous_game_id, None)
        GAMES[game_id] = {"game": game, "last_seen": now}
    session["game_id"] = game_id

    return jsonify({"size": SIZE, "mines": MINES})


@app.route("/api/reveal", methods=["POST"])
def reveal():
    data = request.get_json(silent=True) or {}
    game = _current_game()
    if not game:
        return jsonify({"error": "no game"}), 400

    try:
        r = int(data.get("row"))
        c = int(data.get("col"))
    except (TypeError, ValueError):
        return jsonify({"status": "invalid"}), 400

    result = game.reveal(r, c)
    resp = {"status": result["status"]}
    if result["status"] == "safe":
        resp["value"] = result["value"]
        resp["cells"] = result["cells"]
        resp["won"] = result["won"]
        if result["won"]:
            resp["message"] = "Board cleared. Minefields remember when you found the mines."
    return jsonify(resp)


@app.route("/api/flag", methods=["POST"])
def flag():
    data = request.get_json(silent=True) or {}
    game = _current_game()
    if not game:
        return jsonify({"error": "no game"}), 400
    try:
        r = int(data.get("row"))
        c = int(data.get("col"))
    except (TypeError, ValueError):
        return jsonify({"status": "invalid"}), 400
    return jsonify(game.flag(r, c))


@app.route("/api/log", methods=["GET"])
def log():
    game = _current_game()
    if not game:
        return jsonify({"error": "no game"}), 400
    click_log = game.get_log()
    if click_log is None:
        return jsonify({"error": "not won yet"}), 403
    return jsonify({"moves": click_log})


@app.route("/api/extract", methods=["GET"])
def extract():
    game = _current_game()
    if not game:
        return jsonify({"error": "no game"}), 400
    if not game.won:
        return jsonify({"error": "not won yet"}), 403
    return jsonify({
        "hint": "Minefields remember your last moves. Pair the values: index = v1 * 9 + v2",
        "charset": get_charset(),
        "example": "v1=1, v2=2 -> index=11 -> charset[11]",
    })


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
