# OSCORP — Tembok Api

**Category:** web
**Format:** whitebox — you get the application source
**Flag:** `HackToday26{...}`

---

## Brief

Oscorp's internal network is behind a perimeter control called *Tembok Api*. The
control panel lets operators pull configuration files off the internal store so
they can check a deployment without shell access to the host.

The perimeter screens every request before it reaches a handler. Management
asked for that after the last audit.

The flag is issued by the vault endpoint. You do not have an operator key.

Target: `http://<host>:<port>/`

---

## What you are given

The application source:

| File | What it is |
| --- | --- |
| `src/server.js` | the panel |
| `src/package.json`, `src/package-lock.json` | dependencies |

The panel itself is static and is served by the app; you can read it in a
browser.

You are not given the internal store, nor any running instance's configuration.

---

## Environment

- Node.js 18.1.0, Express 4
- No database. No login. Single container.


## Hints

Available on request from the organiser.

---

