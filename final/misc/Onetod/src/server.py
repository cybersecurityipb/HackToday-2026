import os
import random
import socket
import socketserver
import time
from collections import defaultdict, deque

HOST = "0.0.0.0"
PORT = int(os.environ.get("PORT", "9999"))
FLAG = os.environ.get("FLAG") or "HackToday26{local_test_flag}"

H = 8
W = 12
NUM_BOARDS = 3
TIME_LIMIT = 30.0
TILE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
NUM_TYPES = 16

DIRS = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def make_board():
    tiles = []
    for _ in range((H * W) // 2):
        ch = random.choice(TILE_CHARS[:NUM_TYPES])
        tiles += [ch, ch]
    random.shuffle(tiles)
    grid = [["."] * (W + 2) for _ in range(H + 2)]
    k = 0
    for r in range(1, H + 1):
        for c in range(1, W + 1):
            grid[r][c] = tiles[k]
            k += 1
    return grid


def connectable(grid, r1, c1, r2, c2):
    hh, ww = len(grid), len(grid[0])
    inf = 9
    best = [[[inf] * 4 for _ in range(ww)] for _ in range(hh)]
    dq = deque()
    for d, (dr, dc) in enumerate(DIRS):
        nr, nc = r1 + dr, c1 + dc
        if (nr, nc) == (r2, c2):
            return True
        if 0 <= nr < hh and 0 <= nc < ww and grid[nr][nc] == "." and best[nr][nc][d] > 0:
            best[nr][nc][d] = 0
            dq.append((nr, nc, d, 0))
    while dq:
        r, c, d, t = dq.popleft()
        for nd, (dr, dc) in enumerate(DIRS):
            nt = t + (0 if nd == d else 1)
            if nt > 2:
                continue
            nr, nc = r + dr, c + dc
            if (nr, nc) == (r2, c2):
                return True
            if 0 <= nr < hh and 0 <= nc < ww and grid[nr][nc] == "." and nt < best[nr][nc][nd]:
                best[nr][nc][nd] = nt
                dq.append((nr, nc, nd, nt))
    return False


def any_move(grid):
    pos = defaultdict(list)
    for r in range(1, H + 1):
        for c in range(1, W + 1):
            if grid[r][c] != ".":
                pos[grid[r][c]].append((r, c))
    for lst in pos.values():
        n = len(lst)
        for i in range(n):
            for j in range(i + 1, n):
                if connectable(grid, lst[i][0], lst[i][1], lst[j][0], lst[j][1]):
                    return True
    return False


def remaining(grid):
    return sum(1 for r in range(1, H + 1) for c in range(1, W + 1) if grid[r][c] != ".")


def shuffle_remaining(grid):
    cells = [(r, c) for r in range(1, H + 1) for c in range(1, W + 1) if grid[r][c] != "."]
    vals = [grid[r][c] for (r, c) in cells]
    random.shuffle(vals)
    for (r, c), v in zip(cells, vals):
        grid[r][c] = v


class Handler(socketserver.StreamRequestHandler):
    def send(self, msg):
        try:
            self.wfile.write((msg + "\n").encode())
            self.wfile.flush()
        except OSError:
            raise

    def send_board(self, grid):
        self.send("BOARD {} {}".format(H, W))
        for r in range(1, H + 1):
            self.send("".join(grid[r][1:W + 1]))

    def ensure_playable(self, grid):
        guard = 0
        while remaining(grid) > 0 and not any_move(grid) and guard < 50:
            shuffle_remaining(grid)
            guard += 1

    def handle(self):
        self.send("== Onetod ==")
        self.send("Aturan: dua ubin sama bisa dihilangkan jika dapat dihubungkan")
        self.send("sebuah garis dengan MAKSIMAL 2 belokan, hanya melewati sel kosong '.'")
        self.send("(jalur boleh keluar satu langkah dari tepi papan).")
        self.send("Koordinat: baris 0..{} (atas->bawah), kolom 0..{} (kiri->kanan).".format(H - 1, W - 1))
        self.send("Kirim gerakan: 'r1 c1 r2 c2'.  Balasan: 'OK <sisa>' atau 'NO <alasan>'.")
        self.send("Jika papan buntu, otomatis diacak (pesan 'SHUFFLE' lalu 'BOARD ...').")
        self.send("Kosongkan {} papan dalam {:.0f} detik untuk mendapatkan flag.".format(NUM_BOARDS, TIME_LIMIT))
        self.send("Mulai!")

        start = time.time()
        for b in range(NUM_BOARDS):
            self.send("PAPAN {}/{}".format(b + 1, NUM_BOARDS))
            grid = make_board()
            self.ensure_playable(grid)
            self.send_board(grid)

            while remaining(grid) > 0:
                left = TIME_LIMIT - (time.time() - start)
                if left <= 0:
                    self.send("TIMEOUT. Terlalu lambat -- otomatiskan solvernya.")
                    return
                try:
                    self.connection.settimeout(left)
                    line = self.rfile.readline()
                except socket.timeout:
                    self.send("TIMEOUT.")
                    return
                except OSError:
                    return
                if not line:
                    return

                try:
                    r1, c1, r2, c2 = map(int, line.split())
                except ValueError:
                    self.send("NO format-salah")
                    continue

                if not (0 <= r1 < H and 0 <= c1 < W and 0 <= r2 < H and 0 <= c2 < W):
                    self.send("NO di-luar-papan")
                    continue
                if (r1, c1) == (r2, c2):
                    self.send("NO ubin-sama")
                    continue

                a = (r1 + 1, c1 + 1)
                z = (r2 + 1, c2 + 1)
                if grid[a[0]][a[1]] == "." or grid[z[0]][z[1]] == ".":
                    self.send("NO ubin-kosong")
                    continue
                if grid[a[0]][a[1]] != grid[z[0]][z[1]]:
                    self.send("NO tidak-cocok")
                    continue
                if not connectable(grid, a[0], a[1], z[0], z[1]):
                    self.send("NO tidak-terhubung")
                    continue

                grid[a[0]][a[1]] = "."
                grid[z[0]][z[1]] = "."
                rem = remaining(grid)
                self.send("OK {}".format(rem))

                if rem > 0 and not any_move(grid):
                    self.ensure_playable(grid)
                    self.send("SHUFFLE")
                    self.send_board(grid)

        self.send("SELESAI! Flag: {}".format(FLAG))


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    with Server((HOST, PORT), Handler) as srv:
        print("Onetod listening on {}:{}".format(HOST, PORT), flush=True)
        srv.serve_forever()
