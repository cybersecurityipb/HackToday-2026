# OSCORP — Tembok Api. Deployment notes

For maintainers, not for players. The player-facing description is `README.md`
at the repo root, hints included; those are handed out on request. The handout
itself is the zip built by `tools/make-dist.sh`.

```mermaid
graph LR
    S["src/<br/>satu berkas, tanpa komentar"]
    S --> Z["tembok-api.zip<br/>hanya src/"]
    S --> P["container di host<br/>src/ + Dockerfile + compose.yaml"]
```

## What the challenge is

Two defects in one Node/Express app have to be used **together**; neither is
enough on its own.

| # | Defect | Effect |
| --- | --- | --- |
| 1 | `req.query.nama` can be an **object**, not a string | `fs.readFileSync` duck-types it as a URL, so an attacker-built object names any file |
| 2 | The perimeter filter and Node decode the value a **different number of times** | a blocked keyword can be smuggled past the filter |

Then a third stage: the file you reach holds the operator key, and the key has
to be used against `/vault`. The flag is not in any file, so the bypass alone
never yields it.

`docs/SOLVE.md` is the manual walkthrough; `solver/exploit.py` is the reference
exploit and doubles as the regression test.

## Layout

```
.
├── README.md                      player-facing: deskripsi + hints
├── compose.yaml                   satu-satunya topologi, dipakai lokal dan di host
├── Dockerfile                     pinned base image, npm ci
├── docker-entrypoint.sh           renders runtime config, seeds, plants the flag
├── .env.example
├── tembok-api.zip                 distributable: isinya hanya src/
├── src/
│   ├── server.js                  the challenge
│   ├── package.json
│   ├── package-lock.json
│   └── public/                    the panel (static)
├── rootfs/
│   └── opt/tembok/
│       ├── catatan.conf           catatan operator; disemai ke /srv/tembok saat start
│       └── key.txt                kunci vault; nilai tetap, bukan dari environment
├── solver/
│   └── exploit.py                 reference exploit + self-test
├── docs/
│   ├── BRIEF.md                   teks untuk deskripsi soal di platform
│   ├── DEPLOY.md                  this file
│   └── SOLVE.md                   walkthrough (spoilers)
├── tools/
│   ├── make-dist.sh               builds tembok-api.zip
│   ├── deploy.sh                  ship sources, build on the host, verify
│   └── bootstrap-host.sh          prepare a fresh host, then deploy
└── dist/
    └── tembok-api/                intermediate tree used to build the zip
```

There is exactly one topology file. An earlier version kept a second,
image-only compose file for the test host; that split is gone, because the host
builds from source anyway and two files that must stay in step eventually
drift.

**Two versions, one source.** `src/` is byte-identical in the deploy tree and in
the handout. The handout is only `src/` — no Dockerfile, no entrypoint, no
deployment notes, no README, and **no comments at all**. The challenge
description is shown by the platform; the text to paste into it is
`docs/BRIEF.md`.

Comments were removed from the *shared* source, not from the handout alone, so
each version stays a single file and there is no second copy that can drift.
What that costs is the inline explanations — which is why the reasoning behind
the guard and the supervisor lives in this file and in `docs/SOLVE.md` instead
of next to the code.

The handout is still meant to be read. The decoys survive: `/berkas/:nama` still
answers `410`, and the two unused helpers are still there, so a player still has
to work out which path is live.

```bash
tools/make-dist.sh          # regenerate tembok-api.zip after any change
```

The script fails the build if a spoiler, a solution artefact, a real-looking
flag, or **any comment at all** ends up in the handout.

## Platform contract

The event runs GZCTF, which injects the per-team flag into the container as the
environment variable **`GZCTF_FLAG`**. The container reads that name; a
deployment that supplies some other name will not start.

| Variable | Per team? | Notes |
| --- | --- | --- |
| `GZCTF_FLAG` | **yes** — the platform sets it | The container refuses to start without it, deliberately: the source is handed to players, so a default would leak the live flag |
| `TEMBOK_PORT` | per host | Host port only; the container port is always `3000` |

The vault key is deliberately **not** an environment variable. Its value is the
same on every instance and organisers should not have to configure anything for
it, so it is hardcoded as a file: `rootfs/opt/tembok/key.txt`. `compose.yaml`
carries a placeholder default for the flag so the challenge runs locally with no
configuration; that default is **not** a live flag.

`container_name` is deliberately not set: the platform runs one instance per
team, and a fixed name collides as soon as two land on the same host.

## Running it

```bash
docker compose up -d --build
# panel on http://localhost:18301

python3 solver/exploit.py --host 127.0.0.1 --port 18301 --selftest
```

`--selftest` exits non-zero unless the whole chain works.

On a real host, `tools/bootstrap-host.sh` installs docker, opens the firewall,
writes `/opt/tembok/.env`, deploys, and runs the self-test from inside the host.
`tools/deploy.sh` ships the sources, builds there, and **refuses to report
success unless the running container carries a fingerprint of everything under
`src/`** as `TEMBOK_BUILD` — a hash of the whole tree rather than of
`server.js` alone, because otherwise an edit to the static panel would slip
past the gate. That gate exists because a silent failure here already cost a
host: the DoS guard was in the source but had never reached the container.

## Version pinning — read this before touching the base image

The entire challenge rests on `fs.readFileSync` accepting a plain object as a
URL, via duck-typing on `.href` and `.origin`. That behaviour was closed in
later Node releases. Measured directly:

| Image | `fs.readFileSync(<plain object>)` |
| --- | --- |
| `node:18.1.0-bullseye-slim` | **vulnerable** |
| `node:18-slim` (18.20.x, today) | **safe** — `ERR_INVALID_ARG_TYPE` |
| `node:20-slim` | vulnerable, but the tag floats and can change without notice |

So `node:18-slim` today would build a challenge that cannot be solved, with no
error message anywhere. `Dockerfile` pins `18.1.0` deliberately.

Dependencies are pinned the same way: `npm ci` with a committed
`package-lock.json`. `express` is declared as `^4.18.2`, so `npm install` would
resolve a different tree on every build.

## Four things the deployment must not get wrong

### 1. The flag must never exist on disk or in the environment

The file sink reads any path, so a flag in a file is a one-request solve, and a
flag in the environment is reachable through `/proc`. The entrypoint therefore
writes the flag to `/run/tembok/flag`, the app reads it at start and unlinks it,
and the entrypoint `unset`s `GZCTF_FLAG` before starting node. After that the
flag lives only in process memory.

Unsetting the variable is **not** enough by itself, and that was measured the
hard way. Docker puts the container environment in the memory block belonging to
PID 1, and `unset` only rewrites the shell's own list — `/proc/1/environ` keeps
the original block, so both secrets stayed readable:

    GET /berkas?nama=/proc/1/environ   ->  HTTP 200
    TEMBOK_KUNCI=...  GZCTF_FLAG=HackToday26{...}
    (the key was still an environment variable at the time)

One request returned the key and the flag together, skipping the whole challenge.
What closes it is the uid boundary — `/proc/<pid>/environ` is `0400`, owned by its
process — so the app must not run as root. See the next section.

Both dead ends are asserted in `docs/SOLVE.md`.

### 2. The app must not run as root

A root app can read the environ of every root process in the container,
including PID 1's, and PID 1's is where Docker left `GZCTF_FLAG`. So the
entrypoint stays root — its memory block is then root-owned and unreadable by
the app — while node is dropped to the image's `node` user through `setpriv`.

Two consequences fall out of that:

- `cap_drop: ALL` alone is not enough. Measured: with every capability dropped
  `setpriv` fails with `setresuid failed: Operation not permitted`. `SETUID` and
  `SETGID` are added back, and nothing else.
- There is no `chown` anywhere, because `chown` needs `CAP_CHOWN` and that stays
  dropped. `/run/tembok` gets its ownership from the tmpfs `uid=`/`gid=` mount
  options, and the flag is written **as** the app user through stdin, so it never
  appears in any process's arguments. The entrypoint verifies that ownership at
  start and refuses to run if it is wrong, rather than silently serving an
  instance that can never read its flag.

### 3. The vault key must not ship in the handout

The app source is whitebox, so a real key committed in `src/` would be readable
by every player. The real key lives in `rootfs/opt/tembok/key.txt`, which is
never part of the handout; the entrypoint copies it into the store at start.

The handout ships its own `key.txt` holding a **decoy** value, so a player sees
the shape of the file they are hunting without being handed the answer.
`tools/make-dist.sh` fails the build if the real key, a `HackToday26{...}`-shaped
string, or any comment reaches the handout.

### 4. The file sink must reject non-regular files

The same line that makes the challenge solvable also makes it a denial-of-service
bug: `fs.readFileSync` on `/dev/zero` has no EOF, so it grows its buffer without
bound, and on a pipe it blocks forever. One request did this:

| Request | Before | Now |
| --- | --- | --- |
| `/berkas?nama=/dev/zero` | RSS climbs until the host dies | `404`, ~16 ms |
| `/berkas?nama=/proc/self/fd/1` | blocks forever | `404`, ~15 ms |
| `/berkas?nama=/srv/tembok/key.txt` | `403` (perimeter, as designed) | unchanged |

`src/server.js` rejects anything that is not a regular file, and anything over
1 MB, before reading. The puzzle is unaffected: the vault config is an ordinary
small file, so it passes; `/dev/zero` is not, so it does not.

That guard is backed by limits, so a future hole in it cannot take the host
down again:

| Limit | Value | Why |
| --- | --- | --- |
| `mem_limit` / `memswap_limit` | `192m` | a runaway allocation dies inside the container; no swap means it cannot drag the host I/O down with it |
| `pids_limit` | `96` | fork bombs |
| `cpus` | `1.0` | one busy loop cannot starve the host |
| `logging` | `10m` × `3` | an unbounded json-file log eventually fills the disk, which takes down everything else on the host |

### The supervisor, and why it exists

A hung process is not a dead process. Docker's healthcheck marks it `unhealthy`
and **Docker does not restart a container for that** — which is how the panel
once stayed hung for nine hours with a status of `Up`.

So the entrypoint runs node as a child and probes it every 30 s. On failure it
sends `SIGTERM`, waits 5 s, then `SIGKILL`, so the container exits and
`restart: unless-stopped` raises it again. `SIGTERM` alone is not enough and
that was measured: a stopped process does not run its signal handler, so `TERM`
stays pending and the process survives — and leaving the supervise loop at that
point makes `wait` block forever, so the container never restarts at all.

Regression test for it: freeze the app and confirm it comes back on its own.

```bash
pid=$(docker compose exec -T tembok sh -c \
  'for p in /proc/[0-9]*; do case "$(tr "\0" " " < $p/cmdline)" in *server.js*) echo ${p#/proc/}; break;; esac; done')
docker compose exec -T tembok sh -c "kill -STOP $pid"
# ~35 s later the container should have restarted and be serving again
```

`kill` is not an executable in this image — use the shell builtin, as above.

### Test more than the first start

An earlier version of the entrypoint deleted its own config template after
rendering it. The **first** start worked perfectly and every restart after it
died with exit code 2 — the container then sat in a crash loop, so nothing
looked wrong until something restarted it. The defect only surfaces on the
second start.

```bash
docker compose up -d --force-recreate && python3 solver/exploit.py --selftest
docker compose restart               && python3 solver/exploit.py --selftest
docker compose down && docker compose up -d && python3 solver/exploit.py --selftest
```

Keep `docker-entrypoint.sh` idempotent: it must not delete or move any file it
needs on the next start.

## Facts for the platform team

One stateless container. No volumes, no database, no external services, no
registry access at runtime.

| | |
| --- | --- |
| Container port | `3000` |
| Time to serving | **~280 ms** |
| Memory | **~20 MiB** (limit 192 MiB) |
| State | none — the image plus two environment variables, nothing else |

**Open the published port on the host firewall.** A default-deny host will run
the container happily and silently drop every request to it — which looks
exactly like the challenge being broken.

The container is *meant* to be compromised, so it runs `read_only`, with
`cap_drop: ALL` and `no-new-privileges`. Keep all three.

`read_only` is why `/srv/tembok` is a tmpfs and why `catatan.conf` lives in the
image at `/opt/tembok/catatan.conf` instead of `/srv/tembok/`: a tmpfs over
`/srv/tembok` shadows whatever the image baked there, so the entrypoint seeds it
again on every start.

## Provenance

The idea is adapted from **simplewaf** (corCTF 2022, by Strellic): the same
family of bug, where a filter and a consumer read the same value differently.
The target, the blocked keyword, the parameter names, the vault stage, the panel
and the decoy routes are all rewritten, so the original payload does not apply
here.
