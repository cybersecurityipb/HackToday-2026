import random
import time

SIZE = 16
MINES = 38  # ~15% density

# Charset untuk decoding index -> character.
# index = value1 * 9 + value2  →  0..80
# Saat runtime, charset di-override dari challenge/charset.json
# (di-generate oleh generate_seed.py sesuai board).
CHARSET = (
    "abcdefghijklmnopqrstuvwxyz"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "0123456789"
    "_{}<> "
)

import json as _json, os as _os

def get_charset():
    path = _os.path.join(_os.path.dirname(__file__), "challenge", "charset.json")
    if _os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as _f:
                return _json.load(_f)["charset"]
        except Exception:
            pass
    return CHARSET

_CHARSET_PATH = _os.path.join(_os.path.dirname(__file__), "challenge", "charset.json")
if _os.path.exists(_CHARSET_PATH):
    try:
        with open(_CHARSET_PATH, "r", encoding="utf-8") as _f:
            CHARSET = _json.load(_f)["charset"]
    except Exception:
        pass


def find_reference_log(mines, nums, flag):
    """Cari 2*len(flag) safe cell distinct sedemikian sehingga
    pair nilai berurutan memetakan (via charset khusus) ke flag.

    Karena angka 7/8 jarang di board, nilai cell hanya dipakai 0..4.
    Tiap karakter flag di-assign pasangan nilai (a,b) dengan a*9+b
    sebagai slot charset-nya. Mengembalikan (log, charset) atau None.
    """
    from collections import defaultdict

    pools = defaultdict(list)
    for r in range(SIZE):
        for c in range(SIZE):
            if mines[r][c] == 0:
                pools[nums[r][c]].append((r, c))

    # kandidat pasangan dengan nilai umum (0..4)
    candidates = [(a, b) for a in range(5) for b in range(5)]

    used_cells = set()
    used_pairs = set()
    char_to_pair = {}
    seq_pairs = []  # per-karakter flag: (a, b)

    for ch in flag:
        if ch in char_to_pair:
            seq_pairs.append(char_to_pair[ch])
            continue
        placed = False
        for (a, b) in candidates:
            if (a, b) in used_pairs:
                continue
            if not pools[a] or not pools[b]:
                continue
            available_a = [c for c in pools[a] if c not in used_cells]
            if not available_a:
                continue
            a_cell = available_a[0]
            available_b = [c for c in pools[b] if c not in used_cells and c != a_cell]
            if not available_b:
                continue
            # jangan konsumsi cell final dulu — pakai hitungan kasar:
            # butuh minimal (jumlah pemakaian value a + 1) cell of a, dst.
            char_to_pair[ch] = (a, b)
            used_pairs.add((a, b))
            seq_pairs.append((a, b))
            placed = True
            break
        if not placed:
            return None

    # sekarang bangun sequence cell yang konsisten
    counts = defaultdict(int)
    for (a, b) in seq_pairs:
        counts[a] += 1
        counts[b] += 1
    for v, need in counts.items():
        if len(pools[v]) < need:
            return None

    used_cells = set()
    seq = []
    for (a, b) in seq_pairs:
        a_cell = next(c for c in pools[a] if c not in used_cells)
        used_cells.add(a_cell)
        b_cell = next(c for c in pools[b] if c not in used_cells)
        used_cells.add(b_cell)
        seq.append(a_cell)
        seq.append(b_cell)

    # susun charset: slot a*9+b berisi karakter flag-nya
    charset = list(
        "abcdefghijklmnopqrstuvwxyz"
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
        "0123456789"
        "_{}<> "
    )
    # padding dengan karakter lain sampai 81
    extra = "!@#$%^&*()+-=[];:',./?`~|\\\" "
    for ch in extra:
        if len(charset) >= 81:
            break
        if ch not in charset:
            charset.append(ch)
    while len(charset) < 81:
        charset.append('?')

    for ch, (a, b) in char_to_pair.items():
        charset[a * 9 + b] = ch

    log = []
    t = 1000
    for (r, c) in seq:
        log.append({"r": r, "c": c, "t": t, "value": nums[r][c]})
        t += 137
    return log, "".join(charset)


def generate_board(seed: str):
    rng = random.Random(seed)
    mines = [[0] * SIZE for _ in range(SIZE)]
    placed = 0
    while placed < MINES:
        r = rng.randint(0, SIZE - 1)
        c = rng.randint(0, SIZE - 1)
        if mines[r][c] == 0:
            mines[r][c] = 1
            placed += 1

    nums = [[-1] * SIZE for _ in range(SIZE)]
    for r in range(SIZE):
        for c in range(SIZE):
            if mines[r][c] == 1:
                continue
            count = 0
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < SIZE and 0 <= nc < SIZE and mines[nr][nc] == 1:
                        count += 1
            nums[r][c] = count
    return mines, nums


def is_playable(mines):
    total = sum(sum(row) for row in mines)
    if total > SIZE * SIZE * 0.20 or total < 10:
        return False
    # tidak boleh ada blok 3x3 penuh mine
    for r in range(SIZE - 2):
        for c in range(SIZE - 2):
            block = sum(mines[r + dr][c + dc] for dr in range(3) for dc in range(3))
            if block == 9:
                return False
    # harus ada minimal 1 safe cell "0" (titik awal nyaman)
    for r in range(SIZE):
        for c in range(SIZE):
            if mines[r][c] == 0:
                count = sum(
                    mines[r + dr][c + dc]
                    for dr in (-1, 0, 1) for dc in (-1, 0, 1)
                    if (dr, dc) != (0, 0)
                    and 0 <= r + dr < SIZE and 0 <= c + dc < SIZE
                )
                if count == 0:
                    return True
    return False


def generate_playable_board(seed: str):
    attempt = 0
    while True:
        s = seed if attempt == 0 else f"{seed}_{attempt}"
        mines, nums = generate_board(s)
        if is_playable(mines):
            return mines, nums, s
        attempt += 1
        if attempt > 200:
            raise RuntimeError("Tidak bisa generate board playable")


class Game:
    def __init__(self, seed: str):
        self.seed = seed
        self.mines, self.nums, self.actual_seed = generate_playable_board(seed)
        self.reset()
        self.start_time = None

    def reset(self):
        self.revealed = [[False] * SIZE for _ in range(SIZE)]
        self.flagged = [[False] * SIZE for _ in range(SIZE)]
        self.click_log = []
        self.game_over = False
        self.won = False
        self.start_time = None

    def start(self):
        self.start_time = time.time()

    def _now_ms(self):
        if self.start_time is None:
            return 0
        return int((time.time() - self.start_time) * 1000)

    def reveal(self, r, c):
        if self.game_over or self.won:
            return {"status": "game_over"}
        if not (isinstance(r, int) and isinstance(c, int) and 0 <= r < SIZE and 0 <= c < SIZE):
            return {"status": "invalid"}
        if self.revealed[r][c] or self.flagged[r][c]:
            return {"status": "already"}

        if self.mines[r][c] == 1:
            self.game_over = True
            return {"status": "game_over"}

        t = self._now_ms()
        new_cells = self._flood_reveal(r, c, t)
        self._check_win()

        return {
            "status": "safe",
            "value": self.nums[r][c],
            "cells": new_cells,
            "won": self.won,
        }

    def _flood_reveal(self, r, c, t):
        new_cells = []
        stack = [(r, c)]
        while stack:
            cr, cc = stack.pop()
            if not (0 <= cr < SIZE and 0 <= cc < SIZE):
                continue
            if self.revealed[cr][cc] or self.flagged[cr][cc]:
                continue
            if self.mines[cr][cc] == 1:
                continue

            self.revealed[cr][cc] = True
            self.click_log.append({"r": cr, "c": cc, "t": t, "value": self.nums[cr][cc]})
            new_cells.append({"r": cr, "c": cc, "v": self.nums[cr][cc]})

            if self.nums[cr][cc] == 0:
                for dr in (-1, 0, 1):
                    for dc in (-1, 0, 1):
                        if dr == 0 and dc == 0:
                            continue
                        stack.append((cr + dr, cc + dc))
        return new_cells

    def _check_win(self):
        safe_total = SIZE * SIZE - sum(sum(row) for row in self.mines)
        revealed_count = sum(1 for row in self.revealed for x in row if x)
        if revealed_count == safe_total:
            self.won = True
            self.game_over = True

    def flag(self, r, c):
        if self.game_over or self.won:
            return {"status": "game_over"}
        if not (isinstance(r, int) and isinstance(c, int) and 0 <= r < SIZE and 0 <= c < SIZE):
            return {"status": "invalid"}
        if self.revealed[r][c]:
            return {"status": "already"}
        self.flagged[r][c] = not self.flagged[r][c]
        return {"status": "ok", "flagged": self.flagged[r][c]}

    def get_log(self):
        if not self.won:
            return None
        import json, os
        path = os.path.join(os.path.dirname(__file__), "challenge", "reference_log.json")
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            # Hanya kembalikan canonical moves jika seed yang dipakai BENAR
            correct_seed = data.get("seed")
            if correct_seed and self.actual_seed == correct_seed:
                return data["moves"]
        # Seed salah atau file tidak ada: kembalikan click_log pemain biasa
        # (ini tidak akan di-decode ke flag yang benar)
        return self.click_log

    def extract_flag(self, moves=None):
        """index = value1 * 9 + value2  →  CHARSET[index]"""
        clicks = moves if moves is not None else self.get_log() or []
        if len(clicks) < 2:
            return None
        charset = get_charset()
        chars = []
        for i in range(0, len(clicks) - 1, 2):
            a = clicks[i]["value"]
            b = clicks[i + 1]["value"]
            if 0 <= a <= 8 and 0 <= b <= 8:
                idx = a * 9 + b
                if idx < len(charset):
                    chars.append(charset[idx])
        return "".join(chars)
