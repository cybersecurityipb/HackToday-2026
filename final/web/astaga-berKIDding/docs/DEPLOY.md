# astaga berKIDding — deployment notes

For maintainers, not for players. The page players see is `README.md`; the text
to paste into the platform description is `docs/BRIEF.md`.

## Blackbox

The source under `app/` never leaves this repository. There is no handout and no
distribution step — players get a running instance and nothing else.

That is the one structural difference from `quals/web/TembokApi`, where the
challenge is whitebox and `tools/make-dist.sh` builds a zip of `src/`. Here
there is nothing to build, so there is no script and no build-time gate needed;
the thing that must not leak (the source) is simply never copied anywhere.

Because players cannot read the code, the discovery work lives in two places:

1. **The rejection panel on `/admin`.** A rejection there reports the `kid` the
   pass asked for and what the verifier made of it. That is how a player learns
   the header name exists at all. Every other page just refuses.
2. **`/healthz` and the sidebar status card**, which both name the key
   directory. Knowing the base path is what makes the traversal depth certain
   rather than a guess.

The three published articles carry **no hints at all** on purpose — they are
ordinary internal write-ups (an office plant, a standup time, an offsite). Do
not turn them back into documentation of the keyring service; the puzzle is
meant to be found in the application.

No page decodes a pass for the reader: the header and payload have to be pulled
apart by hand. `solver/exploit.py` asserts this (no `eyJ`, no `"alg"` on the
front page; `/profile` is gone).

## What the challenge is

One defect, reachable through a page designed to explain itself. In
`app/app.py`, `verify_token` builds its key path out of the *unverified* pass
header:

```python
key_path = KEYS_DIR + "/" + kid        # KEYS_DIR = "/apps/keys"
```

No normalisation, no containment check. Looking up a signing key therefore
becomes "read any regular, readable file" — so any file whose contents an
attacker can *predict* becomes a valid signing key. `/proc/sys/kernel/ostype`
holds `Linux\n`, which is public and fixed, so an `editor` pass can be forged
and the flag collected from the Editor's Desk.

The exploit never reads a key file, and no endpoint ever returns one. `kid` only
has to *name* a file with predictable contents; the server then verifies the
forged pass with a secret the attacker already knows. Keeping it that way is the
design constraint described under "do not add a file-content sink" below.

The guards around it are deliberately correct and are asserted as such: the key
must be a **regular** file, must be **non-empty**, and the algorithm must be in
a whitelist. That closes `alg: none` and `/dev/null`, so the intended route is
the one the player has to find. `docs/SOLVE.md` is the full walkthrough.

### The key directory holds two keys, and no decoys

`app/keys/` holds exactly `reader.key` and `editor.key` — the two roles the site
uses — both chmod `440 root:appgrp` by the Dockerfile. There is no planted empty
file and no decoy key: the base image already ships empty regular files
(`/etc/environment`, `/etc/subuid`), so the "empty key" rule stays reachable
through traversal, and `reader.key` / `editor.key` themselves are the only
unreadable secrets.

### The rejection messages are deliberately verbose

The debug panel is the intended starting point, so it names what went wrong:

| `kid` | message |
| --- | --- |
| absent | falls back to `reader.key` |
| `null` | `kid cannot be null` |
| `""` / whitespace | `kid cannot be empty` |
| a number or list | `kid must be a string, got int` |
| `' OR 1=1--` | `Key file not found: /apps/keys/' OR 1=1--` |
| `../../etc/environment` | `Empty key` |
| `alg: none` | `Algorithm not allowed: none` |

`solver/tester.py` prints that whole table in one run, which is the fastest way
to check the panel still behaves after a change.

The not-found message **echoes the path**, and that is the single biggest hint in
the challenge: it names the key directory and shows that `kid` is joined onto it.
It is intentional — the puzzle is meant to be about *which file to name*, not
about guessing a directory layout. To soften it later, drop the path and keep the
directory only.

What the messages never do is return the contents of a key file. Assertion for
that: the exploit only ever names files with fixed public contents.

## Layout

```
.
├── README.md                  player-facing: title, author, description
├── compose.yaml               one topology, used locally and on the host
├── .env.example
├── app/
│   ├── Dockerfile             python:3.11-slim, non-root uid 1001, gunicorn
│   ├── requirements.txt       pinned: Flask 3.0.3, PyJWT 2.9.0, gunicorn 23.0.0
│   ├── app.py                 the challenge
│   ├── keys/                  reader.key, editor.key (440)
│   ├── templates/             base, index, article, login, admin, denied
│   └── static/style.css
├── solver/
│   ├── jwtkit.py              shared JWT/HMAC + HTTP primitives
│   ├── solve.py               reference solver
│   ├── tester.py              probes the debug panel with malformed kid values
│   ├── tokens.py              generates ready-made passes for manual testing
│   ├── exploit.py             exploit + 17 hardening/regression assertions
│   └── verify.sh              end-to-end build/boot/solve/assert
└── docs/
    ├── BRIEF.md               text for the platform description
    ├── DEPLOY.md              this file
    └── SOLVE.md               walkthrough (spoilers)
```

There is exactly one topology file. Nothing is committed twice and nothing has
to be regenerated after an edit.

## Platform contract

GZCTF injects the per-team flag into the container as **`GZCTF_FLAG`**. The
container reads that name and refuses to start without it.

| Variable | Per team? | Notes |
| --- | --- | --- |
| `GZCTF_FLAG` | **yes** — the platform sets it | the container refuses to start without it; there is no fallback in the code |
| `KEYRING_PORT` | per host | host port only; the container port is always `5000` |

`container_name` is deliberately **not** set: the platform runs one instance per
team, and a fixed name collides as soon as two land on the same host.

The image is `hacktoday26/keyring:latest`, built from `app/` only.

### The value in `compose.yaml` is not a live flag

`compose.yaml` carries a concrete value so the challenge runs locally with no
configuration, and `solver/verify.sh` asserts against it.

**Never deploy without `GZCTF_FLAG` from the platform.** The default lives in
this repository, so an instance running with it is solvable by anyone who can
read the repo. The code-side guard does not save you here: compose supplies a
value, so the container starts happily with the default. Letting the platform
inject is the only thing that makes the flag per-team.

## Why the flag may live in the environment here

Docker leaves the container environment in PID 1's memory block, readable at
`/proc/1/environ`. In Tembok Api that was fatal, because that challenge has a
**file sink**: the endpoint returned the contents of any file it was pointed at,
so one request returned the flag directly.

This challenge has no such sink. The primitive is not "return the contents of a
file", it is "use the contents of a file as an HMAC key":

```python
with open(key_path, "rb") as handle:
    key = handle.read()
...
return jwt.decode(token, key, algorithms=[alg])
```

The bytes are never returned to the client. The only observable is whether the
resulting signature verifies — a one-bit oracle — and PyJWT 2.9.0 compares with
`hmac.compare_digest`, so there is no timing leak either (verified by reading
`jwt.algorithms.HMACAlgorithm.verify` in the built image). To use
`/proc/1/environ` as a key, an attacker must already know its exact bytes,
including the flag. Knowing it is the same as having it.

That reasoning is not left as prose: `solver/exploit.py` signs a pass with a
plausible guess at that file's contents and asserts the server rejects it.

If a future version of this challenge ever returns file contents to the client,
this section becomes wrong and the flag must move out of the environment (and
out of `/proc`) the way Tembok Api does it.

## Why there is no entrypoint

Tembok Api needs `docker-entrypoint.sh` because it plants the flag as a file
owned by the app user, which needs `setpriv`, `CAP_SETUID`/`CAP_SETGID`, a
tmpfs, and an idempotency argument that once cost them a crash loop.

Here the flag arrives through the environment and the application writes
nothing at all. So there is no entrypoint, no tmpfs for challenge data, no
capabilities, and no restart path that can be non-idempotent — the container is
stateless by construction. A restart is the same as a first start.

Running as a non-root user is done by the image's `USER appuser` (uid 1001),
not by a privilege drop at run time, so `cap_drop: ALL` costs nothing here.

## Four things the deployment must not get wrong

### 1. Never deploy without `GZCTF_FLAG`

See above. The compose default is a real-looking flag that lives in the repo.

### 2. `--preload` must stay on the gunicorn command line

`app.py` refuses to start without `GZCTF_FLAG`. Where that check runs decides
whether a misconfigured instance **fails fast** or **hangs silently**. Measured
on the built image, bare `docker run -e GZCTF_FLAG=`:

| gunicorn command | What happens |
| --- | --- |
| without `--preload` | container stays **`Running`**; 40 worker respawns in 8 s; the socket is bound, so the port is open and every request **hangs** — `curl` gave up after 8 s with `http=000` |
| with `--preload` | exits **1** immediately: `GZCTF_FLAG is not set -- refusing to start` |

Without `--preload` the app is imported inside a worker, and the master answers a
failing worker by respawning it forever. The container looks healthy at the
Docker level while serving nothing. Note that Docker does **not** restart a
container that is merely `unhealthy` — it only restarts one that has exited — so
`restart: unless-stopped` will not rescue that state.

`solver/verify.sh` step 7 asserts the fail-fast behaviour, so removing
`--preload` fails the verification rather than shipping.

### 3. The file guard, the key files, and the resource limits must stay

The line that makes the challenge solvable also makes it a denial-of-service bug:
the key file is read wholesale. `os.path.isfile` is what keeps that safe,
because it admits only regular files. Measured in the image:

| Path | `os.path.isfile` | Effect if it were read |
| --- | --- | --- |
| `/dev/zero` | `False` | RSS climbs until the host runs out of memory |
| `/dev/null` | `False` | rejected anyway as an empty key |
| `/proc/self/fd/1` | `False` | blocks forever on a pipe |
| `/proc/sys/kernel/ostype` | `True` | the intended route |

All three non-regular paths are asserted as `401` in `solver/exploit.py`, and
the limits in `compose.yaml` (`mem_limit`/`memswap_limit` 192m, `pids_limit` 96,
`cpus` 1.0, bounded json-file logs) are the second net: if the guard is ever
weakened, the damage stops inside the container instead of taking the host down.

`memswap_limit` is set equal to `mem_limit` so a runaway process cannot escape
into swap and drag host I/O down with it.

The empty-key guard stays in the code, and the verifier asserts it through
`../../etc/environment` — an empty regular file the base image already ships, so
no planted file is needed.

### 4. Keep the runtime hardened, and do not add a file-content sink

`read_only: true`, `cap_drop: ALL` and `no-new-privileges:true` all stay. Two
specific ways to break this challenge later:

- **Flask debug mode.** `app.run(debug=True)` in `app.py` is for local use only;
  with it, the Werkzeug debugger offers an interactive console, which is remote
  code execution — and with RCE the flag in the environment *is* readable, which
  is the one thing this design otherwise tolerates.
- **Any endpoint that returns file contents.** That is Tembok Api's bug, not
  this one. Adding such an endpoint here would turn
  `kid: ../../proc/1/environ` from a dead end into a one-request solve.

## Running it

```bash
docker compose up -d --build
# notes on http://localhost:5000

python3 solver/solve.py                 # reference solver
python3 solver/tester.py                # what the debug panel says for each kid
python3 solver/tokens.py                # ready-made passes to paste by hand
python3 solver/exploit.py               # same chain + 17 assertions
./solver/verify.sh                      # build, boot, solve, exploit, assert
```

`verify.sh` exits non-zero unless every step passes, including the fail-fast
check in step 7. Restart behaviour is worth a second pass too, since the first
start is the one that hides defects:

```bash
docker compose restart && python3 solver/exploit.py
docker compose down && docker compose up -d && python3 solver/exploit.py
```

## Facts for the platform team

One stateless container. No volumes, no database, no external services, no
registry access at runtime.

| | |
| --- | --- |
| Container port | `5000` |
| Time to serving | **~4.0 s** from `docker compose up -d` (includes compose overhead) |
| Time to `healthy` | **~8.7 s** — dominated by `start_period: 10s`, not by the app |
| Memory | **~34 MiB** (limit 192 MiB) |
| PIDs | 4 |
| State | none — the image plus `GZCTF_FLAG`, nothing else |

The page pulls two webfonts from Google Fonts. If a player's network blocks that,
the stylesheet falls back to system fonts and the site stays usable; no part of
the challenge depends on them.

**Open the published port on the host firewall.** A default-deny host will run
the container happily and silently drop every request to it, which looks exactly
like the challenge being broken.

Flag format for the platform template: `HackToday26{...}`.

## Provenance

The bug class is the well-known *JWT `kid` path traversal / key confusion*. What
is rewritten here is the target: an internal notes portal with tiered passes,
per-role key files on disk, and guards that were made genuinely correct so that
`alg: none` and `/dev/null` are closed and the player has to reach a file whose
contents can be predicted.
