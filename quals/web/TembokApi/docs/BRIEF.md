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

---

## Rules

- One flag per team; each deployment carries its own.
- Do not attack the host or other teams.
- Do not brute force. Everything you need is in the source you have been given.
- AI assistants are permitted (free tiers only). Reading the official Node.js
  and Express documentation is encouraged.

---

## Hints

Available on request from the organiser.

---

## Getting started

Open the panel. There are two forms: one fetches a file from the internal
store, one submits an operator key to the vault. Try them both with ordinary
values first, and note exactly what each one returns — including the wording of
any refusal and any error code.
