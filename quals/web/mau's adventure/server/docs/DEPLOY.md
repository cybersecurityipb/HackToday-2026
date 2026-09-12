# mau's adventure — Deployment Guide

Instructions and technical specifications for CTF platform administrators.

---

## Quick Start

```bash
cd server
docker compose up -d --build
# Access the web interface at http://localhost:8080
```

To run the automated exploit verification against the running container:
```bash
python3 solver/exploit.py --host 127.0.0.1 --port 8080
```

---

## Version Pinning

The challenge environment is pinned to ensure deterministic behavior across architectures:

| Component | Pinned Version | Rationale |
| --- | --- | --- |
| Base Image | `node:20.18.0-bullseye-slim` | Ensures consistent JavaScript prototype traversal and HTTP header parsing across Linux/Darwin/Windows |
| NPM Packages | Committed `package-lock.json` | Pinned `express@4.19.2`, `express-session@1.18.0`, `canvas@2.11.2` |
| Client Three.js | `three@0.160.0` (vendored CDN fallback) | Guarantees WebGL viewport, CRT curvature shaders, and hitbox raycasting render identically |

---

## Security & Architecture Considerations

### 1. Flag Security & Memory Confinement
- The challenge flag is supplied at runtime via `GZCTF_FLAG` (or `FLAG`).
- The flag is stored exclusively in process memory inside `certStore`. It is never written to disk or logged to stdout.
- The flag is only released when the registrar quorum is satisfied on the internal print endpoint. It is rendered directly into the certificate PNG image (never returned as plaintext JSON). Competitors must inspect the image.

### 2. Multi-Stage Defense in Depth
1. **FSM Validation Gate**: Requests to move between non-adjacent rooms or pickup items out-of-order are rejected with HTTP 403.
2. **Denylist Recon Filter**: `deepApply()` rejects `'__proto__'`, forcing players to discover the `constructor.prototype` gadget.
3. **Decoupled Sink vs Null-Prototype Decoy**:
   - Decoy `/api/admin/legacy-verify` uses `Object.create(null)` and is cryptographically immune to prototype pollution.
   - The real sink reads from `scheduleCache` (plain Object).
4. **Quorum Limit-Overrun Race Condition**:
   - Calling `/internal/certificate/print` sequentially marks the student record as issued and blocks further issuance (HTTP 409).
   - Winning requires concurrent requests landing within the simulated 40ms print queue delay to trigger the dual-registrar quorum (`current >= 2`).
5. **Anti-Brute-Force Rate Limiting (PoW)**:
   - Failing verification more than 4 times activates an escalating SHA-256 proof-of-work middleware, preventing automated fuzzy testing from flooding the service.

---

## Resource Limits & Platform Facts

| Metric | Specification |
| --- | --- |
| Service Container | 1 stateless container |
| Internal Port | `3000` |
| Published Port | `${PORT:-8080}:3000` |
| Memory Footprint | ~45 MiB average (capped at `256 MiB`) |
| CPU Allocation | `1.0` core |
| Start Time | ~400 ms to serving |
| Persistence | Completely stateless (session store held in memory) |

---

## Automated Verification Checklist

```bash
# 1. Run complete unit and security regression test suite:
npm test

# 2. Test Docker Compose cold start & restart idempotency:
docker compose down && docker compose up -d --build
python3 solver/exploit.py --host 127.0.0.1 --port 8080 --selftest
docker compose restart
python3 solver/exploit.py --host 127.0.0.1 --port 8080 --selftest
```
