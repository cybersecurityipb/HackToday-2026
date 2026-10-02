"""
keyring -- internal notes (a small monthly journal for the platform team).

CTF challenge (web exploitation / medium, blackbox). This service is
*intentionally* vulnerable.

Root cause: the JWT `kid` (key id) header is concatenated into a filesystem path
without sanitisation, so signing-key lookup degrades into an arbitrary read of
any *regular*, *readable* file on the host. Any file whose contents the attacker
can predict -- e.g. /proc/sys/kernel/ostype, which holds "Linux\\n" -- becomes a
valid signing key, and a pass carrying arbitrary claims can be forged.

Nothing on the site decodes a token for the reader, and the articles are
deliberately unrelated to the mechanics: the header and payload have to be
pulled apart by hand. The single surface that talks about internals is the
rejection panel on the Editor's Desk, which reports the `kid` a pass asked for
and what the verifier made of it.
"""

from __future__ import annotations

import base64
import functools
import json
import os
from datetime import datetime, timedelta, timezone

import jwt
from flask import Flask, g, jsonify, redirect, render_template, request, url_for

# --- configuration -----------------------------------------------------------

KEYS_DIR = "/apps/keys"
DEFAULT_KID = "reader.key"
DEFAULT_ALGORITHM = "HS256"
ALLOWED_ALGORITHMS = ("HS256", "HS384", "HS512")
TOKEN_TTL = timedelta(hours=8)
COOKIE_NAME = "keyring_token"
SERVICE_VERSION = "2.4.1"

EDITOR_ROLE = "editor"

# The flag is injected per deployment by the platform as GZCTF_FLAG. There is
# deliberately no fallback in the code: a default baked into the image would
# hand a guessable flag to every instance the platform forgets to inject into.
# The container refuses to start instead.
FLAG = os.environ.get("GZCTF_FLAG", "").strip()
if not FLAG:
    raise SystemExit("GZCTF_FLAG is not set -- refusing to start")

# --- content -----------------------------------------------------------------
#
# Ordinary internal write-ups. They carry no hints about passes, keys, or the
# flag on purpose: the puzzle is meant to be found in the application, not in
# the prose.

ARTICLES = [
    {
        "slug": "office-fern",
        "category": "OFFICE",
        "date": "March 4, 2026",
        "author": "Dita",
        "minutes": 3,
        "title": "The office fern is fine, actually",
        "teaser": (
            "It dropped every frond in January and we all quietly assumed the "
            "worst. It has since grown four new ones."
        ),
        "body": [
            "The fern by the fourth-floor window lost every frond in the second "
            "week of January. Nobody watered it over the holidays, the radiator "
            "runs hot, and by the time anyone noticed it looked like a small "
            "brown sculpture of a fern. We put it in the corridor and moved on.",
            "Two months later it has four new fronds, all of them slightly "
            "lopsided toward the window. The lesson, if there is one, is that "
            "we are bad at telling dormant from dead. Someone has now taped a "
            "watering rota to the wall next to it, which will hold until roughly "
            "the end of the month.",
        ],
    },
    {
        "slug": "standup-at-0940",
        "category": "PROCESS",
        "date": "March 12, 2026",
        "author": "Yoga",
        "minutes": 2,
        "title": "Why standup moved to 09:40",
        "teaser": (
            "Twenty minutes of the day were being spent in a lift queue. "
            "The fix was not a better lift."
        ),
        "body": [
            "Standup used to be at 09:20. On paper that is a fine time. In "
            "practice it collided with the building's morning rush, and four of "
            "us were reliably arriving eight minutes late with a coffee and an "
            "apology, which is a bad way to start a meeting about blockers.",
            "We moved it to 09:40 and the lateness disappeared. Nothing else "
            "changed: same agenda, same fifteen-minute cap, same room. The lift "
            "queue after 09:35 is two people deep instead of twenty, which turns "
            "out to be the entire difference.",
        ],
    },
    {
        "slug": "offsite-notes",
        "category": "TEAM",
        "date": "March 21, 2026",
        "author": "Nadia",
        "minutes": 4,
        "title": "Three things we kept from the offsite",
        "teaser": (
            "Most offsite resolutions die within a fortnight. These three are "
            "still standing, so they are worth writing down."
        ),
        "body": [
            "We came back from the offsite with a long list and, predictably, "
            "kept almost none of it. Three things survived. A shared document "
            "for decisions, so that 'we agreed to do X' has a date attached to "
            "it. A rule that a meeting needs a written question before it gets "
            "scheduled. And a standing snack budget, which everyone assumed "
            "would be the first casualty and is somehow the most popular.",
            "The pattern, as far as I can tell, is that the ones that stuck were "
            "cheap and mechanical. Nothing that required anyone to change how "
            "they think about their work on a Tuesday afternoon. We will try "
            "the ambitious ones again next year and probably keep none of them "
            "again.",
        ],
    },
]

ARTICLES_BY_SLUG = {entry["slug"]: entry for entry in ARTICLES}

app = Flask(__name__)


@app.context_processor
def inject_identity():
    """Every page needs the current role for the navigation bar."""
    claims = getattr(g, "claims", None)
    role = claims.get("role") if claims else None
    if role is None:
        role = peek_role(extract_token())
    return {
        "role": role,
        "version": SERVICE_VERSION,
    }


class TokenError(Exception):
    """Application-level pass rejection, surfaced to the debug panel."""


# --- pass helpers ------------------------------------------------------------


def read_key_file(kid: str) -> bytes:
    """Load the signing key referenced by `kid` (used when issuing a pass)."""
    key_path = os.path.join(KEYS_DIR, kid)
    if not os.path.isfile(key_path):
        raise TokenError("Key file not found")
    with open(key_path, "rb") as handle:
        key = handle.read()
    if not key:
        raise TokenError("Empty key")
    return key


def issue_token(subject: str, role: str, kid: str = DEFAULT_KID) -> str:
    now = datetime.now(timezone.utc)
    claims = {"sub": subject, "role": role, "iat": now, "exp": now + TOKEN_TTL}
    return jwt.encode(
        claims, read_key_file(kid), algorithm=DEFAULT_ALGORITHM, headers={"kid": kid}
    )


def verify_token(token: str) -> dict:
    """Verify a pass using the key named by its `kid` header.

    VULNERABLE: `kid` is attacker-controlled and is joined onto KEYS_DIR without
    any normalisation or containment check, so `../../proc/sys/kernel/ostype`
    resolves to a file the attacker can read and predict.
    """
    header = peek_header(token)
    kid = header.get("kid", DEFAULT_KID)
    alg = header.get("alg", DEFAULT_ALGORITHM)

    # `kid` has to be a usable name before it can be joined onto a path. Without
    # these the failure would be a TypeError, which explains nothing to whoever
    # is holding the malformed pass.
    if kid is None:
        raise TokenError("kid cannot be null")
    if not isinstance(kid, str):
        raise TokenError(f"kid must be a string, got {type(kid).__name__}")
    if not kid.strip():
        raise TokenError("kid cannot be empty")

    key_path = KEYS_DIR + "/" + kid

    # Only regular files: this rejects character devices such as /dev/null, and
    # with them the unbounded reads (/dev/zero) and the blocks (pipes) that would
    # otherwise make this endpoint a denial-of-service bug.
    #
    # The path is echoed on purpose. The rejection panel is the one place that
    # tells a player where keys are kept and how `kid` is used to find one; a
    # value that is not a key file therefore reports the directory it looked in.
    if not os.path.isfile(key_path):
        raise TokenError(f"Key file not found: {key_path}")

    with open(key_path, "rb") as handle:
        key = handle.read()

    # A rotated-out key is left behind as an empty file on purpose, so this
    # fires instead of a pass quietly verifying against nothing.
    if not key:
        raise TokenError("Empty key")

    if alg not in ALLOWED_ALGORITHMS:
        raise TokenError(f"Algorithm not allowed: {alg}")

    return jwt.decode(token, key, algorithms=[alg])


def peek_header(token: str) -> dict:
    """Decode the header segment without verifying anything.

    PyJWT's own `get_unverified_header` rejects a `kid` that is not a string,
    which would replace a useful rejection message with a library error, so the
    segment is read directly here. Verification still goes through PyJWT.
    """
    try:
        segment = token.split(".")[0]
        padded = segment + "=" * (-len(segment) % 4)
        header = json.loads(base64.urlsafe_b64decode(padded))
    except Exception:
        return {}
    return header if isinstance(header, dict) else {}


def peek_role(token: str | None) -> str | None:
    """Role carried by a pass, best effort -- for the navigation bar only.

    This never authorises anything: routes still go through require_role. It
    exists so the header reflects the pass the visitor is carrying instead of
    always offering to issue a new one.
    """
    if not token:
        return None
    try:
        return verify_token(token).get("role")
    except Exception:
        return None


def extract_token() -> str | None:
    """Pass from the Authorization header, the session cookie, or ?token=."""
    authorization = request.headers.get("Authorization", "")
    if authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    if request.cookies.get(COOKIE_NAME):
        return request.cookies[COOKIE_NAME]
    return request.args.get("token") or None


def wants_json() -> bool:
    """CLI clients (curl, solver) get JSON; browsers get HTML."""
    if request.args.get("format") == "json":
        return True
    accept = request.headers.get("Accept", "")
    return "text/html" not in accept.lower()


def denied(code: int, title: str, message: str, heading: str = "keyring", debug: dict | None = None):
    if wants_json():
        payload = {"error": message, "status": code}
        if debug:
            payload["debug"] = debug
        return jsonify(payload), code
    return (
        render_template(
            "denied.html", code=code, title=title, message=message, heading=heading, debug=debug
        ),
        code,
    )


def require_role(*roles: str):
    """Require a verified pass, optionally restricted to the given roles."""

    def decorator(view):
        @functools.wraps(view)
        def wrapper(*args, **kwargs):
            token = extract_token()
            if not token:
                return denied(
                    401,
                    "Reader Pass",
                    "No pass found. Claim a free reader pass from the front page.",
                    heading="Notes",
                )
            try:
                claims = verify_token(token)
            except TokenError as exc:
                return denied(401, "Reader Pass", f"Pass rejected: {exc}", heading="Notes")
            except jwt.PyJWTError as exc:
                return denied(401, "Reader Pass", f"Pass rejected: {exc}", heading="Notes")
            except Exception as exc:  # malformed kid/alg types, undecodable payload
                return denied(401, "Reader Pass", f"Pass rejected: {exc}", heading="Notes")

            g.claims = claims
            role = claims.get("role")
            if roles and role not in roles:
                required = " or ".join(roles)
                return denied(
                    403,
                    "Reader Pass",
                    f"Your pass is valid as {role}, but this page requires {required}.",
                    heading="Notes",
                )
            return view(*args, **kwargs)

        return wrapper

    return decorator


# --- routes ------------------------------------------------------------------


@app.get("/")
def index():
    if wants_json():
        return jsonify(
            service="keyring",
            version=SERVICE_VERSION,
            articles=[
                {"slug": entry["slug"], "category": entry["category"], "title": entry["title"]}
                for entry in ARTICLES
            ],
        )
    return render_template("index.html", articles=ARTICLES)


@app.route("/login", methods=["GET", "POST"])
def login():
    """Issue a reader pass. A name, and nothing else -- no account, no password."""
    if request.method == "GET":
        return render_template("login.html")

    data = request.get_json(silent=True) or request.form
    name = (data.get("name") or "reader").strip()[:40] or "reader"
    token = issue_token(name, "reader")

    if wants_json():
        response = jsonify(
            token=token,
            subject=name,
            role="reader",
            expires_in=int(TOKEN_TTL.total_seconds()),
        )
    else:
        response = redirect(url_for("index"))
    response.set_cookie(COOKIE_NAME, token, httponly=True, samesite="Lax")
    return response


@app.post("/logout")
def logout():
    response = redirect(url_for("index"))
    response.delete_cookie(COOKIE_NAME)
    return response


@app.get("/article/<slug>")
@require_role("reader", "editor")
def article(slug: str):
    entry = ARTICLES_BY_SLUG.get(slug)
    if entry is None:
        return denied(404, "Not found", "No such article.", heading="Notes")
    if wants_json():
        return jsonify(
            slug=entry["slug"],
            category=entry["category"],
            title=entry["title"],
            date=entry["date"],
            author=entry["author"],
            body=entry["body"],
        )
    return render_template("article.html", entry=entry)


@app.get("/admin")
def admin():
    """Editor's Desk -- editor passes only, and the flag lives here.

    Unlike every other page, a rejection here explains itself: the panel reports
    which `kid` the pass asked for and what the verifier made of it. That is the
    intended starting point for anyone debugging a pass by hand.
    """
    token = extract_token()
    if not token:
        return denied(
            401,
            "Editor's Desk",
            "No pass found. Claim a free reader pass from the front page.",
            heading="Editor's Desk",
        )

    header = peek_header(token)
    raw_kid = header.get("kid", DEFAULT_KID)
    debug = {
        "kid": "null" if raw_kid is None else str(raw_kid),
        "alg": str(header.get("alg", DEFAULT_ALGORITHM)),
    }

    try:
        claims = verify_token(token)
    except (TokenError, jwt.PyJWTError) as exc:
        debug["reason"] = str(exc)
        return denied(401, "Editor's Desk", "Pass rejected.", heading="Editor's Desk", debug=debug)
    except Exception as exc:
        debug["reason"] = str(exc)
        return denied(401, "Editor's Desk", "Pass rejected.", heading="Editor's Desk", debug=debug)

    g.claims = claims
    role = claims.get("role")
    if role != EDITOR_ROLE:
        debug["reason"] = (
            f"pass is valid as '{role}', but the Editor's Desk requires '{EDITOR_ROLE}'"
        )
        return denied(
            403,
            "Editor's Desk",
            f"Your pass is valid as {role}. The Editor's Desk is for {EDITOR_ROLE} passes "
            "only -- unpublished proofs stay locked.",
            heading="Editor's Desk",
            debug=debug,
        )

    if wants_json():
        return jsonify(flag=FLAG, sub=claims.get("sub"), role=role)
    return render_template("admin.html", flag=FLAG, claims=claims)


@app.get("/healthz")
def healthz():
    return jsonify(
        status="ok",
        service="keyring",
        version=SERVICE_VERSION,
        keys_dir=KEYS_DIR,
    )


@app.errorhandler(404)
def not_found(_error):
    return denied(404, "Not found", "Page not found.", heading="keyring")
