import os
import sys
import time
import random
import signal
import hashlib
import base64
from collections import deque
from Crypto.Cipher import AES
from Crypto.Util.Padding import pad


#FLAG = os.getenv("GZCTF_FLAG", "HackToday{dummy_local_flag_for_testing}")
FLAG = os.getenv("GZCTF_FLAG")

#FLAG_PATH = "/tmp/flag.txt"
#if os.path.exists(FLAG_PATH):
#    with open(FLAG_PATH, "r") as f:
#        FLAG = f.read().strip()


TIMEOUT = 300 # 5 Menit

# Arah pergerakan
DIRECTIONS = [(0, -1, 'W'), (0, 1, 'S'), (-1, 0, 'A'), (1, 0, 'D')]

# Perbesar limit rekursi untuk generator DFS maze berukuran besar
sys.setrecursionlimit(10000)

def print_flush(text):
    print(text, flush=True)

def timeout_handler(signum, frame):
    print_flush("\n\n[!] TEEET! Waktu 5 menit habis! Sesi ditutup.")
    sys.exit(0)

# GENERATOR LABIRIN (Titik Tengah)
def generate_perfect_maze():
    size = random.choice(range(51, 73, 2))
    maze = [[1] * size for _ in range(size)]
    
    # Start selalu di tengah
    cx, cy = (size // 2) | 1, (size // 2) | 1
    
    def carve(x, y):
        maze[y][x] = 0
        dirs = [(0, -2), (0, 2), (-2, 0), (2, 0)]
        random.shuffle(dirs)
        for dx, dy in dirs:
            nx, ny = x + dx, y + dy
            if 1 <= nx < size-1 and 1 <= ny < size-1 and maze[ny][nx] == 1:
                maze[y + dy//2][x + dx//2] = 0
                carve(nx, ny)
                
    carve(cx, cy)
    return maze, cx, cy

# PENEMPATAN 10-15 PINTU
def place_doors(maze, cx, cy):
    size = len(maze)
    dead_ends = []
    
    # Cari semua jalan buntu
    for y in range(1, size - 1):
        for x in range(1, size - 1):
            if maze[y][x] == 0:
                walls = sum([
                    maze[y-1][x] == 1, 
                    maze[y+1][x] == 1, 
                    maze[y][x-1] == 1, 
                    maze[y][x+1] == 1
                ])
                if walls == 3 and (x, y) != (cx, cy):
                    dead_ends.append((x, y))
                    
    random.shuffle(dead_ends)
    num_doors = random.randint(10, 15)
    num_doors = min(num_doors, len(dead_ends))
    
    doors = dead_ends[:num_doors]
    for dx, dy in doors:
        maze[dy][dx] = 2 # 2 = Pintu Keluar
        
    return doors

# MENCARI RUTE MENGGUNAKAN BFS
def get_door_routes(maze, start_pos, doors):
    routes = {}
    target_doors = set(doors)
    queue = deque([(start_pos[0], start_pos[1], "")])
    visited = set([start_pos])
    
    while queue:
        x, y, path = queue.popleft()
        
        if (x, y) in target_doors:
            routes[(x, y)] = path
            # Tidak di break, lanjutkan BFS untuk mencari pintu lain
            
        for dx, dy, char in DIRECTIONS:
            nx, ny = x + dx, y + dy
            # Jalan (0) dan Pintu (2) boleh dilewati
            if maze[ny][nx] in (0, 2) and (nx, ny) not in visited:
                visited.add((nx, ny))
                queue.append((nx, ny, path + char))
                
    return routes

def main():
    # Setup Timeout Alarm
    signal.signal(signal.SIGALRM, timeout_handler)
    signal.alarm(TIMEOUT)
    
    # Inisialisasi Peta
    maze, px, py = generate_perfect_maze()
    doors = place_doors(maze, px, py)
    routes = get_door_routes(maze, (px, py), doors)
    
    # Penentuan Rute asli & Enkripsi
    true_door = random.choice(list(routes.keys()))
    true_route = routes[true_door]
    
    key = hashlib.sha256(true_route.encode()).digest()
    cipher = AES.new(key, AES.MODE_CBC)
    ciphertext = cipher.encrypt(pad(FLAG.encode(), AES.block_size))
    
    iv_b64 = base64.b64encode(cipher.iv).decode()
    ct_b64 = base64.b64encode(ciphertext).decode()
    
    # Interaksi Pemain
    print_flush("="*50)
    # print_flush("Petunjuk: Ada banyak pintu keluar, tapi hanya 1 key yang benar")
    print_flush("Petakan rute keseluruhan. Catat setiap pergerakan menuju pintu keluar")
    print_flush(f"Batas Waktu: {TIMEOUT//60} Menit\n")
    
    while True:
        # Cek jika pemain menginjak pintu
        if maze[py][px] == 2:
            print_flush("\n" + "*"*40)
            print_flush("KAMU MENEMUKAN SEBUAH PINTU KELUAR!")
            print_flush("Berikut pesan terenskripsi : ")
            print_flush(f"IV  : {iv_b64}")
            print_flush(f"FLAG: {ct_b64}")
            print_flush("\n Apakah rute ini key-nya? mungkin saja ada pintu keluar lain")
            print_flush("Teruslah mengeksplorasi (atau ketik Q untuk keluar)")
            print_flush("*"*40 + "\n")
            
            # Ubah pintu jadi jalan biasa agar pesannya tidak spam jika diinjak lagi
            maze[py][px] = 0 
            
        # Tampilkan Posisi
        print_flush(f"\nPosisi X:{px}, Y:{py}")
        for dx, dy, char in DIRECTIONS:
            nx, ny = px + dx, py + dy
            if maze[ny][nx] == 1:
                print_flush(f"[{char}] Tembok")
            else:
                print_flush(f"[{char}] Jalan") 
                
        print_flush("Pegerakan (W/A/S/D atau Q untuk quit):")
        try:
            move = input().strip()
        except EOFError:
            break
            
        if move == 'Q':
            break
            
        # Validasi Gerak
        moved = False
        for dx, dy, char in DIRECTIONS:
            if move == char:
                if maze[py+dy][px+dx] in (0, 2):
                    px += dx
                    py += dy
                    moved = True
                else:
                    print_flush("\nKamu menabrak tembok")
                    moved = True
                break
                
        if not moved:
            print_flush("\nInput tidak valid. Gunakan W, A, S, D, atau Q")

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass