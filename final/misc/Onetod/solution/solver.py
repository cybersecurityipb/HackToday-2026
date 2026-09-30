import re
import socket
import sys
from collections import defaultdict, deque

DIRS = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def connectable(grid, hh, ww, r1, c1, r2, c2):
    best = [[[9] * 4 for _ in range(ww)] for _ in range(hh)]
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


def find_move(play, H, W):
    grid = [["."] * (W + 2) for _ in range(H + 2)]
    for r in range(H):
        for c in range(W):
            grid[r + 1][c + 1] = play[r][c]
    hh, ww = H + 2, W + 2
    pos = defaultdict(list)
    for r in range(1, H + 1):
        for c in range(1, W + 1):
            if grid[r][c] != ".":
                pos[grid[r][c]].append((r, c))
    for lst in pos.values():
        n = len(lst)
        for i in range(n):
            for j in range(i + 1, n):
                (r1, c1), (r2, c2) = lst[i], lst[j]
                if connectable(grid, hh, ww, r1, c1, r2, c2):
                    return (r1 - 1, c1 - 1, r2 - 1, c2 - 1)
    return None


def main():
    host = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 9999

    sock = socket.create_connection((host, port), timeout=40)
    fr = sock.makefile("r")
    grid = None
    H = W = 0
    last = None

    def readline():
        line = fr.readline()
        return None if not line else line.rstrip("\n")

    def send_move(mv):
        nonlocal last
        last = mv
        sock.sendall("{} {} {} {}\n".format(*mv).encode())

    while True:
        cur = readline()
        if cur is None:
            break
        print(cur)
        if "Flag:" in cur:
            break
        if cur.startswith("BOARD"):
            m = re.match(r"BOARD (\d+) (\d+)", cur)
            H, W = int(m.group(1)), int(m.group(2))
            grid = [list(readline()) for _ in range(H)]
            mv = find_move(grid, H, W)
            if mv:
                send_move(mv)
        elif cur.startswith("OK"):
            rem = int(cur.split()[1])
            grid[last[0]][last[1]] = "."
            grid[last[2]][last[3]] = "."
            if rem == 0:
                continue
            mv = find_move(grid, H, W)
            if mv:
                send_move(mv)
        elif cur.startswith("NO"):
            mv = find_move(grid, H, W)
            if mv:
                send_move(mv)

    sock.close()


if __name__ == "__main__":
    main()
