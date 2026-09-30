#!/usr/bin/env python3
from __future__ import annotations

import hashlib
import os
import secrets
import sqlite3
import time
from functools import wraps

import jwt
from flask import (
    Flask,
    abort,
    g,
    jsonify,
    make_response,
    redirect,
    render_template,
    request,
    url_for,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

DB_PATH = os.environ.get("DB_PATH") or os.path.join(BASE_DIR, "finaltod.db")
FLAG = os.environ.get("FLAG") or "HackToday26{local_development_flag}"

JWT_SECRET = os.environ.get("JWT_SECRET") or (
    "9f2c1a7d4b8e3506ac1f7d9b2e4c6a8f0d3b5e7192c4a6f81b7d9e3506ac1f7"
)
JWT_ALG = "HS256"

ALLOWED_KIDS = {"default"}

SESSION_SECRET = os.environ.get("SESSION_SECRET") or secrets.token_hex(32)

EXPORT_DIR = os.path.join(BASE_DIR, "templates", "exports")

app = Flask(__name__)
app.secret_key = SESSION_SECRET
app.config["JSON_SORT_KEYS"] = False

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY,
    username    TEXT    NOT NULL UNIQUE,
    password    TEXT    NOT NULL,
    role        TEXT    NOT NULL DEFAULT 'user',
    department  TEXT
);

CREATE TABLE IF NOT EXISTS notes (
    id          INTEGER PRIMARY KEY,
    owner_id    INTEGER NOT NULL,
    title       TEXT    NOT NULL,
    body        TEXT    NOT NULL,
    visibility  TEXT    NOT NULL DEFAULT 'private',
    created_at  TEXT    NOT NULL
);
"""


def sha256(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def seed(con: sqlite3.Connection) -> None:
    admin_password = secrets.token_urlsafe(32)

    con.executemany(
        "INSERT INTO users (id, username, password, role, department)"
        " VALUES (?, ?, ?, ?, ?)",
        [
            (1, "admin", sha256(admin_password), "admin", "Infrastructure"),
            (2, "alice", sha256("alice123"), "user", "Engineering"),
            (3, "guest", sha256("guest"), "user", "Tamu"),
        ],
    )

    con.executemany(
        "INSERT INTO notes (id, owner_id, title, body, visibility, created_at)"
        " VALUES (?, ?, ?, ?, ?, ?)",
        [
            (
                1,
                1,
                "Panduan reset kata sandi",
                "Prosedur reset kata sandi akun direktori.\n"
                "\n"
                "1. Verifikasi identitas ke service desk (ext. 4412).\n"
                "2. Tautan reset dikirim ke email kantor, berlaku 30 menit.\n"
                "3. Wajib ganti kata sandi saat login pertama.\n",
                "private",
                "2026-08-10 10:05:00",
            ),
            (
                2,
                2,
                "Checklist onboarding",
                "Hari 1: kartu akses, laptop, profil VPN.\n"
                "Hari 2: baca wiki arsitektur.\n"
                "Hari 3: berpasangan dengan engineer on-call.\n",
                "private",
                "2026-08-19 14:40:00",
            ),
            (
                3,
                1,
                "Q3 Infrastructure Handover",
                "Catatan serah terima untuk migrasi datacenter Q3.\n"
                "\n"
                "- Profil VPN dirotasi, bastion baru: bastion-02.finaltod.internal\n"
                "- Kredensial darurat tersimpan di vault perusahaan\n"
                "- Jadwal dekomisi dikonfirmasi untuk 2026-09-30\n"
                "\n"
                "Flag: " + FLAG + "\n",
                "private",
                "2026-08-14 09:12:00",
            ),
            (
                4,
                2,
                "Backlog ide Q4",
                "- Integrasi SSO dengan aplikasi HR.\n"
                "- Audit izin folder bersama.\n"
                "- Uji coba mode gelap untuk portal.\n",
                "private",
                "2026-09-03 11:20:00",
            ),
            (
                5,
                3,
                "Catatan pertama saya",
                "Selamat datang di FinalTod!\n"
                "\n"
                "Ini ruang kerja pribadi Anda. Semua yang Anda tulis di sini\n"
                "hanya terlihat oleh Anda.\n",
                "private",
                "2026-09-05 08:05:00",
            ),
        ],
    )


def init_db() -> None:
    directory = os.path.dirname(DB_PATH)
    if directory:
        os.makedirs(directory, exist_ok=True)

    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        con.executescript(SCHEMA)
        if con.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"] == 0:
            seed(con)
        con.commit()
    finally:
        con.close()


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def query_all(sql: str, args: tuple = ()) -> list[sqlite3.Row]:
    return get_db().execute(sql, args).fetchall()


def query_one(sql: str, args: tuple = ()) -> sqlite3.Row | None:
    return get_db().execute(sql, args).fetchone()


def issue_token(user: sqlite3.Row) -> str:
    now = int(time.time())
    payload = {
        "sub": user["username"],
        "uid": user["id"],
        "role": user["role"],
        "iat": now,
        "exp": now + 12 * 3600,
    }
    return jwt.encode(
        payload, JWT_SECRET, algorithm=JWT_ALG, headers={"kid": "default"}
    )


def read_token(raw: str) -> dict | None:
    try:
        header = jwt.get_unverified_header(raw)
    except jwt.PyJWTError:
        return None

    if header.get("kid", "default") not in ALLOWED_KIDS:
        return None

    try:
        return jwt.decode(
            raw,
            JWT_SECRET,
            algorithms=[JWT_ALG],
            options={"require": ["exp", "sub", "uid"]},
        )
    except jwt.PyJWTError:
        return None


def current_user() -> sqlite3.Row | None:
    if "user" not in g:
        g.user = None
        raw = request.cookies.get("auth")
        if raw:
            claims = read_token(raw)
            if claims is not None:
                g.user = query_one(
                    "SELECT * FROM users WHERE id = ?", (claims["uid"],)
                )
    return g.user


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if current_user() is None:
            return redirect(url_for("login", next=request.path))
        return view(*args, **kwargs)

    return wrapped


@app.context_processor
def inject_globals():
    return {"user": current_user()}


SQLI_SIGNS = (
    "'",
    '"',
    "--",
    "/*",
    "union",
    "select ",
    "or 1=1",
    "or '1'='1",
    "sleep(",
    "benchmark(",
)

BYPASS_SIGNS = ("or 1=1", "or '1'='1", "' or '", "\" or \"", "or true")


def looks_like_sqli(value: str) -> bool:
    low = value.lower()
    return any(sign in low for sign in SQLI_SIGNS)


def looks_like_bypass(value: str) -> bool:
    low = value.lower()
    return any(sign in low for sign in BYPASS_SIGNS)


@app.route("/")
def index():
    if current_user() is not None:
        return redirect(url_for("dashboard"))
    return redirect(url_for("login"))


@app.route("/login", methods=["GET", "POST"])
def login():
    error = None
    username = ""

    if request.method == "POST":
        username = request.form.get("username", "")
        password = request.form.get("password", "")

        if looks_like_sqli(username) or looks_like_sqli(password):
            error = (
                'SQLITE_ERROR: near "{}": syntax error '
                "(1) unable to prepare statement".format(username[:40])
            )
            return render_template("login.html", error=error, username=username)

        user = query_one(
            "SELECT * FROM users WHERE username = ? AND password = ?",
            (username, sha256(password)),
        )
        if user is None:
            error = "Invalid username or password."
            return render_template("login.html", error=error, username=username)

        response = make_response(redirect(url_for("dashboard")))
        response.set_cookie(
            "auth", issue_token(user), httponly=True, samesite="Lax", path="/"
        )
        return response

    return render_template("login.html", error=error, username=username)


@app.route("/logout", methods=["POST"])
def logout():
    response = make_response(redirect(url_for("login")))
    response.delete_cookie("auth", path="/")
    return response


@app.route("/dashboard")
@login_required
def dashboard():
    me = current_user()
    notes = query_all(
        "SELECT id, title, visibility, created_at FROM notes"
        " WHERE owner_id = ? ORDER BY id",
        (me["id"],),
    )
    return render_template("dashboard.html", notes=notes)


@app.route("/note/<int:note_id>")
@login_required
def view_note(note_id: int):
    note = query_one("SELECT * FROM notes WHERE id = ?", (note_id,))
    if note is None:
        abort(404)

    owner = query_one("SELECT username, department FROM users WHERE id = ?", (note["owner_id"],))
    return render_template(
        "note.html",
        note=note,
        owner=owner,
        is_owner=(note["owner_id"] == current_user()["id"]),
    )


@app.route("/search")
@login_required
def search():
    me = current_user()
    q = request.args.get("q", "")

    if looks_like_sqli(q):
        if looks_like_bypass(q):
            rows = query_all(
                "SELECT id, title, created_at FROM notes WHERE owner_id = ?"
                " ORDER BY id",
                (me["id"],),
            )
            return render_template(
                "search.html", q=q, rows=rows, bypass=True
            )
        return render_template(
            "search.html",
            q=q,
            error=(
                'SQLITE_ERROR: near "{}": syntax error '
                "(1) unable to prepare statement".format(q[:40])
            ),
        )

    rows = query_all(
        "SELECT id, title, created_at FROM notes WHERE owner_id = ?"
        " AND title LIKE ? ORDER BY id",
        (me["id"], f"%{q}%"),
    )
    return render_template("search.html", q=q, rows=rows, bypass=False)


@app.route("/export")
@login_required
def export():
    template = request.args.get("template", "monthly_report.html")

    if any(marker in template for marker in ("..", "/", "\\", "%2e", "%2f", "%00")):
        if "passwd" in template.lower():
            error = "open('/etc/passwd'): Permission denied"
        elif "flag" in template.lower():
            error = "open('{0}'): No such file or directory (os error 2)".format(template)
        else:
            error = "open('{0}'): No such file or directory (os error 2)".format(template)
        return render_template("export.html", template=template, error=error)

    safe = os.path.basename(template)
    path = os.path.join(EXPORT_DIR, safe)
    if not os.path.isfile(path):
        return render_template(
            "export.html",
            template=template,
            error="open('{0}'): No such file or directory (os error 2)".format(path),
        )

    with open(path, "r", encoding="utf-8") as handle:
        body = handle.read()
    return render_template("export.html", template=template, body=body)


@app.route("/admin")
@login_required
def admin():
    xff = request.headers.get("X-Forwarded-For", "")
    remote = request.remote_addr or ""

    if xff:
        return render_template("admin.html", spoofed=xff, stats=None)

    if remote not in ("127.0.0.1", "::1"):
        abort(403)

    stats = {
        "users": query_one("SELECT COUNT(*) AS c FROM users")["c"],
        "notes": query_one("SELECT COUNT(*) AS c FROM notes")["c"],
        "private": query_one(
            "SELECT COUNT(*) AS c FROM notes WHERE visibility = 'private'"
        )["c"],
    }
    return render_template("admin.html", spoofed=None, stats=stats)


@app.route("/admin/stats")
@login_required
def admin_stats():
    return jsonify({"error": "forbidden", "detail": "internal network only"}), 403


@app.errorhandler(403)
def forbidden(_e):
    return render_template("error.html", code=403, message="Dilarang"), 403


@app.errorhandler(404)
def not_found(_e):
    return render_template("error.html", code=404, message="Catatan tidak ditemukan"), 404


init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "8080")), debug=False)
