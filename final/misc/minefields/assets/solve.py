"""Reference solve script for Minefields challenge.
Can test against localhost (default: http://localhost:5000) or remote VPS.

Usage:
    python solve.py [SERVER_URL]
Example:
    python solve.py http://localhost:5000
    python solve.py http://103.160.213.168:5000
"""
import sys
import warnings
import requests
from PIL import Image

warnings.filterwarnings("ignore", category=DeprecationWarning)

SERVER_URL = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://localhost:5000"

print(f"[*] Solving Minefields at: {SERVER_URL}")

# --- Step 0: Extract seed from hint.png (LSB steganography) ---
print("[*] Step 0: Extracting seed from challenge/hint.png...")
img = Image.open("challenge/hint.png").convert("RGB")
bits = []
for r, g, b in img.getdata():
    bits.append(r & 1)
    bits.append(g & 1)
    bits.append(b & 1)

data = bytearray()
for i in range(0, len(bits) - 7, 8):
    byte = 0
    for j in range(8):
        byte = (byte << 1) | bits[i + j]
    if byte == 0:
        break
    data.append(byte)

seed = data.decode("utf-8")
print(f"[+] Extracted seed: {seed}")

# --- Step 1: Start game session ---
print("[*] Step 1: Initializing game session...")
s = requests.Session()
resp = s.post(f"{SERVER_URL}/api/start", json={"seed": seed})
if resp.status_code != 200:
    print(f"[-] Failed to start game: {resp.status_code} {resp.text}")
    sys.exit(1)

board_info = resp.json()
print(f"[+] Game started! Size: {board_info['size']}x{board_info['size']}, Mines: {board_info['mines']}")

# --- Step 2: Solve board ---
print("[*] Step 2: Solving board with safe clicks...")
from game import generate_playable_board, SIZE

mines, nums, _ = generate_playable_board(seed)

won = False
for r in range(SIZE):
    for c in range(SIZE):
        if mines[r][c] == 0:
            res = s.post(f"{SERVER_URL}/api/reveal", json={"row": r, "col": c}).json()
            if res.get("status") == "game_over":
                print(f"[-] Hit mine at ({r}, {c})!")
                sys.exit(1)
            if res.get("won"):
                won = True
                break
    if won:
        break

if not won:
    print("[-] Board was not cleared completely.")
    sys.exit(1)

print("[+] Board cleared! Win achieved.")

# --- Step 3: Fetch log and extraction metadata ---
print("[*] Step 3: Fetching /api/log and /api/extract...")
log_res = s.get(f"{SERVER_URL}/api/log").json()
ext_res = s.get(f"{SERVER_URL}/api/extract").json()

moves = log_res.get("moves")
charset = ext_res.get("charset")

if not moves:
    print(f"[-] /api/log did not return moves: {log_res}")
    sys.exit(1)
if not charset:
    print(f"[-] /api/extract did not return charset: {ext_res}")
    sys.exit(1)

print(f"[+] Retrieved {len(moves)} moves and charset (len={len(charset)})")

# --- Step 4: Decode flag ---
print("[*] Step 4: Decoding flag from move value pairs...")
flag = ""
for i in range(0, len(moves) - 1, 2):
    v1 = moves[i]["value"]
    v2 = moves[i + 1]["value"]
    idx = v1 * 9 + v2
    flag += charset[idx]

print("\n" + "=" * 40)
print(f" FLAG: {flag}")
print("=" * 40)
