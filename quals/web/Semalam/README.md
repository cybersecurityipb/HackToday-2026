# Semalam — Web Exploitation (Hard)

A note-sharing service has a naive SQL filter in front of its search API and a
template preview feature tucked inside the admin console. Getting the flag
requires chaining three bugs: a filter bypass, a privilege escalation, and a
sandbox escape.

| | |
|---|---|
| **Category** | Web Exploitation |
| **Difficulty** | Hard |
| **Flag format** | `HackToday26{...}` |
| **Flag location** | `/flag` inside the container |
| **Suggested points** | 500 (or ~7% of total event points) |
| **Estimated solve time** | 45–120 minutes for a strong team |
| **Deployment** | Docker + docker-compose, single service, ~100 MB RAM |

---

## 1. Player-facing description

> **Semalam**
>
> We just shipped the internal preview build of Semalam, a note-sharing service
> for small teams. Marketing already loves the admin template preview.
> Security was "handled later".
>
> Find the flag. It is sitting at `/flag` on the box.
>
> `http://<host>:8000/`

Attach either the `challenge/` source directory (recommended, see §5) or expose
the URL only.

---

## 2. Quick start

```bash
# 1. Put the real flag in place (the shipped flag.txt is a sample).
echo 'HackToday26{your_real_flag_here}' > flag.txt

# 2. Build and run
docker compose up --build -d

# 3. Check it is alive
curl -s 'http://127.0.0.1:8000/api/notes/search?q=Welcome' | jq .
```

Then, from a clean checkout, confirm the challenge is still solvable:

```bash
python3 solution/solve.py http://127.0.0.1:8000
```

which should print:

```
[+] FLAG: HackToday26{d0ubl3_d3c0d3_un10n_t0_j1nj4_rc3}
```

Stop it with `docker compose down`. The SQLite database lives in `/data` inside
the container and is recreated on a fresh container, so the admin session token
rotates on every `down`/`up`. That is fine — the exploit leaks it live.

---

## 3. Repository layout

```
.
├── docker-compose.yml          # single-service deployment
├── flag.txt                    # sample flag, mounted at /flag
├── challenge/                  # the vulnerable application (handout)
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app.py                  # Flask app: routes, SQL, admin console
│   ├── waf.py                  # the naive keyword filter
│   ├── templates/              # Jinja2 pages
│   └── static/style.css
└── solution/
    ├── solve.py                # full automated exploit chain
    └── WRITEUP.md              # step-by-step solution
```

---

## 4. The intended chain

Three vulnerabilities, each gating the next:

1. **Double URL-decoding defeats the filter** (`app.py`, `/api/notes/search`).
   The request filter inspects the raw query value, then the handler calls
   `unquote()` on it again before interpolating it into SQL. Encoding a payload
   twice means the filter sees only harmless `%XX` sequences.
2. **UNION-based SQL injection leaks the admin session token**, because the
   app has no parameterised queries and stores sessions server-side in the
   `users` table. Replaying the token as the `session` cookie grants admin.
3. **Jinja2 SSTI with a charmless blacklist leads to RCE** (`/admin/render`).
   The filter rejects `_` and `.`, but Jinja decodes `\x5f` inside string
   literals and the `attr` filter replaces dotted access, so
   `lipsum|attr("\x5f\x5fglobals\x5f\x5f")` is still reachable.

The full walkthrough, including the exact payloads, is in
[`solution/WRITEUP.md`](solution/WRITEUP.md).

---

## 5. Deployment notes for organisers

* **Give players the source.** The filter-bypass step depends on noticing the
  `unquote()` call *after* the `waf.check()` call. As a pure black box that is
  guesswork; as a white box it is a crisp "read the code" moment. This is also
  how most CTF web challenges with a custom filter are distributed.
* **Run it behind TLS** if the event is public, and give it a hostname such as
  `semalam.ctf.example`.
* **Resource limits.** `docker compose up` with no limits is fine for small
  events. For large ones add `deploy.resources.limits` (0.5 CPU / 256 MB is
  plenty) and put a reverse proxy in front for rate limiting.
* **Do not leave the container running between events** with a real flag on
  disk; the RCE is trivially reachable by anyone who reads this repo.
* **The flag is world-readable** (`chmod 444`) on purpose. The app runs as the
  unprivileged `ctf` user, so the post-exploitation step needs read access.
* **Reset between attempts** is not required — every solve starts by leaking the
  current token from the database.

### Rebuilding with a different flag

```bash
echo 'HackToday26{...}' > flag.txt && docker compose up -d --build
```

`docker-compose.yml` bind-mounts `./flag.txt` at `/flag` read-only, so you do
not need to rebuild the image just to change the flag (but `--build` is cheap).

---

### Deploying on GZCTF (dynamic container)

The event platform is GZCTF, which runs one container per team and injects the
per-team flag as the `GZCTF_FLAG` environment variable.
[`challenge/docker-entrypoint.sh`](challenge/docker-entrypoint.sh) writes that
value to `/flag` on start, so the intended `cat /flag` RCE reads the team's real
flag.

```bash
# build and push to a registry GZCTF can pull from
docker build -t <registry>/semalam:latest quals/web/Semalam/challenge
docker push <registry>/semalam:latest
```

In the challenge admin form set **Container Image** to that reference and
**Service Port** to **8000** (gunicorn's port). Configure the flag as a dynamic
template (e.g. `HackToday26{[GUID]}`) under *Edit Flags*; GZCTF fills
`GZCTF_FLAG` from it. Locally, `docker compose up` still works — it bind-mounts
`flag.txt` at `/flag` and leaves `GZCTF_FLAG` unset.

---

## 6. Progressive hints

Release these one at a time. Each is deliberately partial.

<details>
<summary>Hint 1 — How do I break in?</summary>

`/api/notes/search` builds its SQL statement with an f-string. Read the handler
top to bottom and look at the *order* of the filter call and the `unquote()`
call. Which value does each one see?
</details>

<details>
<summary>Hint 2 — The filter keeps eating my payload</summary>

The filter is applied to the value Flask hands the view. The SQL statement is
built from a value that has been decoded one extra time. What happens if you
percent-encode your payload twice?

Compare:

```
q=' UNION SELECT ...        -> 403
q=%2527%2520%2555...        -> ?
```
</details>

<details>
<summary>Hint 3 — I have SQL injection. Now what?</summary>

The endpoint returns exactly four columns: `id, title, body, author`. The
`users` table has five. Pick the four that matter, and note that sessions are
stored in the database, so the token itself is a column you can select.

Stuck on the trailing `%'`? The `-- ` comment is filtered too — encode it.
</details>

<details>
<summary>Hint 4 — I am admin, how do I get code execution?</summary>

`/admin/render` calls `render_template_string()` on input. The blacklist removes
`_` and `.` only. Jinja2 string literals process C-style escapes, so `_` can be
written as `\x5f`, and `|attr(...)` performs attribute access without a dot.
</details>

<details>
<summary>Hint 5 — Full payload (spoilers)</summary>

```
GET /api/notes/search?q=<double-url-encoded>
  zzzz' UNION SELECT id,username,password_hash,session_token FROM users-- -

POST /admin/render          Cookie: session=<leaked token>
  {{lipsum|attr("\x5f\x5fglobals\x5f\x5f")|attr("\x5f\x5fgetitem\x5f\x5f")("os")
   |attr("popen")("cat /flag")|attr("read")()}}
```
</details>

---

## 7. Troubleshooting

| Symptom | Cause |
|---|---|
| The search API returns `403` with `reason` | Working as intended — that is the filter. |
| `query failed` / `syntax error near ...` | Your injection is not valid SQLite. Check the column count and the comment. |
| `/admin/render` says `character '.' is not allowed` | You put a literal `.` (usually in a file path) in the template. Write it as `\x2e`. |
| The rendered output is empty | The command produced no stdout. Try `id` or `ls /` first; stderr is not captured. |
| Flag file missing | `FLAG_PATH` points somewhere that does not exist. It defaults to `/flag`. |

---

## 8. Unintended-solution review

* **Cracking the admin password hash** — not viable. The seeded password is
  `secrets.token_hex(32)` and PBKDF2-HMAC-SHA256 with 120 000 iterations.
* **Registering an admin account** — `POST /register` hardcodes `role='user'`.
* **Reading `/flag` through the app** — no endpoint returns the flag; it is only
  reachable through the SSTI. The unused `read_flag()` helper is dead code.
* **Blind SQLi / time-based** — unnecessary. `UNION` works, which is intended.
* **Template filter bypass without `attr`** — `{{request["application"]...}}`
  is blocked because `__getitem__` still needs `_`. `|attr` (or `|map`/`|select`
  tricks) is the intended route; any working variant is accepted.
* **Empty `q`** — returns only public notes, no error, no injection.

---

## 9. Agentic-traffic firewall (operator telemetry)

The app ships with [`challenge/agentic_firewall.py`](challenge/agentic_firewall.py),
a middleware that flags and optionally blocks requests that look like an
automated **LLM agent** rather than a human with a browser, and raises a
notification when it fires. It lets organisers see *whether an autonomous agent
solved the box* — it is **not** part of the intended vulnerability chain.

**How it decides.** Three signal families are summed into a score:

* *Client fingerprint* — HTTP-library / headless / known-AI-crawler User-Agent,
  and non-browser header shape (no `Accept-Language`, no `sec-*` client hints,
  no `Referer` on API calls).
* *Behaviour* — hitting `/api/...` or `/admin/...` without ever loading the HTML
  page or `static/style.css`, and a super-human request cadence.
* *Prompt-injection honeypot* — hidden instructions in `robots.txt` and an
  invisible page element tell "automated assistants" to call
  `/internal/agent-verify`. A human never does; an agent that reads content and
  acts on it trips the wire immediately. (Borrowed from the prompt-injection
  theme of Microsoft's *Firewalls to Secure Dynamic LLM Agentic Networks*,
  [arXiv:2502.01822](https://arxiv.org/abs/2502.01822) — instead of quarantining
  injected instructions we plant our own and watch who obeys.)

**Notifications** go to three places: a `[agentic-firewall]` JSON line on stderr
(captured by gunicorn), a JSONL file (`AGENTIC_ALERT_LOG`), and an admin-only
feed at `GET /admin/alerts` (also surfaced in the admin console). If
`AGENTIC_WEBHOOK_URL` is set it also POSTs a Slack/Discord-style message.

**Configuration** (environment variables):

| Variable | Default | Meaning |
|---|---|---|
| `AGENTIC_FIREWALL_MODE` | `monitor` | `monitor` = detect + notify only; `block` = also return `403`; `off` = disabled |
| `AGENTIC_BLOCK_THRESHOLD` | `4` | score at/above which a request is treated as "agentic" |
| `AGENTIC_ALERT_LOG` | next to the DB | JSONL alert file |
| `AGENTIC_WEBHOOK_URL` | *(unset)* | optional alert webhook |

> **Note on the intended solve.** The reference `solve.py` uses `urllib` with a
> non-browser User-Agent and double-encoded payloads, so it is *correctly*
> flagged as agentic. In the default `monitor` mode it still succeeds — the hit
> is only logged. Setting `AGENTIC_FIREWALL_MODE=block` turns the challenge into
> "solve it without tripping the agent detector"; expect `solve.py` and plain
> `curl` to start receiving `403`s.

---

## 10. Credits and licence

Written as a training challenge. Sample flag in `flag.txt` is a placeholder and
contains no real secret. Use it however you like.
