# [REDACTED] University — mau's adventure

**Category:** web  
**Format:** whitebox — you get the application source  
**Flag:** `HackToday26{endoscopia_means_to_look_inside_the_body_and_mutate_shared_in_memory_references}`  

---

## Brief

endacopia

Target: `http://<host>:<port>/`

---

## What you are given

The challenge handout (located in `player/` or `maus-adventure.zip`) contains:

| File | Description |
| --- | --- |
| `server.js` | Express.js application backend & academic state logic |
| `index.html` | Retro 2.5D PlayStation 2 style canvas game & point-and-click engine |
| `game-visuals.js` | Procedural pixel art renderer & 3D room geometries |
| `package.json`, `package-lock.json` | Pinned application dependencies |

---

## Environment

- Node.js 20.18.0 (LTS Bullseye-slim), Express 4.19.2
- In-memory state tracking per session (express-session)
- Pure client-side WebGL (Three.js 0.160.0) rendering inside vintage 4:3 CRT monitor chassis
- Single stateless Docker container
