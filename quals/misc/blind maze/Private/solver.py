import sys
import re
import hashlib
import base64
import time
from pwn import *
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

# Perbesar batas rekursi
sys.setrecursionlimit(10000)

HOST = '103.160.213.168'
PORT = 6767

OPPOSITE = {'W': 'S', 'S': 'W', 'A': 'D', 'D': 'A'}
visited = set()

def try_decrypt(pure_path, iv_b64, ct_b64):
    try:
        key = hashlib.sha256(pure_path.encode()).digest()
        iv = base64.b64decode(iv_b64)
        ct = base64.b64decode(ct_b64)
        
        cipher = AES.new(key, AES.MODE_CBC, iv)
        pt = unpad(cipher.decrypt(ct), AES.block_size)
        return pt.decode()
    except Exception:
        return None

def explore(io, start_time, path_coords, out):
    """
    out: Teks buffer layar yang sudah dibaca dari langkah sebelumnya.
    """
    # 1. Ekstrak koordinat X dan Y saat ini dari teks 'out'
    pos_match = re.search(r"Posisi X:(\d+), Y:(\d+)", out)
    if not pos_match:
        return
    
    x, y = int(pos_match.group(1)), int(pos_match.group(2))
    current_pos = (x, y)
    visited.add(current_pos)

    # 2. Cek apakah menginjak Pintu Keluar
    if "KAMU MENEMUKAN SEBUAH PINTU KELUAR!" in out:
        iv = re.search(r"IV\s+:\s+(.+)", out).group(1).strip()
        ct = re.search(r"FLAG:\s+(.+)", out).group(1).strip()
        
        # Konversi koordinat menjadi string arah murni tanpa backtrack
        pure_path = ""
        for i in range(len(path_coords) - 1):
            px, py = path_coords[i]
            nx, ny = path_coords[i+1]
            if nx == px and ny == py - 1: pure_path += 'W'
            elif nx == px and ny == py + 1: pure_path += 'S'
            elif nx == px - 1 and ny == py: pure_path += 'A'
            elif nx == px + 1 and ny == py: pure_path += 'D'

        log.info(f"Pintu ditemukan! Rute murni: {pure_path}")
        
        flag = try_decrypt(pure_path, iv, ct)
        
        if flag and "Hacktoday" in flag:
            elapsed_time = time.time() - start_time
            log.success("="*50)
            log.success(f"BINGO! KUNCI BENAR!")
            log.success(f"FLAG       : {flag}")
            log.success(f"WAKTU SOLVE: {elapsed_time:.2f} detik")
            log.success("="*50)
            io.sendline(b"Q")
            sys.exit(0)
        else:
            log.warning("Kunci salah (Pintu jebakan). Melanjutkan eksplorasi...")

    # 3. Deteksi arah jalan yang bisa dilewati
    available_moves = []
    for d in ['W', 'A', 'S', 'D']:
        if f"[{d}] Jalan" in out or f"[{d}] Pintu" in out:
            available_moves.append(d)
            
    # 4. Rekursi DFS
    for move in available_moves:
        nx, ny = x, y
        if move == 'W': ny -= 1
        elif move == 'S': ny += 1
        elif move == 'A': nx -= 1
        elif move == 'D': nx += 1
        
        next_pos = (nx, ny)
        if next_pos not in visited:
            # MAJU: Kirim perintah pergerakan
            io.sendline(move.encode())
            
            # BACA layar setelah maju
            next_out = io.recvuntil(b"Pegerakan (W/A/S/D atau Q untuk quit):\n").decode()
            
            # REKURSI dengan posisi baru dan layar baru
            explore(io, start_time, path_coords + [next_pos], next_out)
            
            # MUNDUR (Backtrack) jika buntu
            back_move = OPPOSITE[move]
            io.sendline(back_move.encode())
            
            # BACA layar agar sinkron sebelum loop berlanjut
            io.recvuntil(b"Pegerakan (W/A/S/D atau Q untuk quit):\n")

def main():
    start_time = time.time()
    log.info(f"Menghubungkan ke server {HOST}:{PORT}...")
    io = remote(HOST, PORT)
    
    # Baca data pertama kali dari server
    out = io.recvuntil(b"Pegerakan (W/A/S/D atau Q untuk quit):\n").decode()
    
    pos_match = re.search(r"Posisi X:(\d+), Y:(\d+)", out)
    if not pos_match:
        log.failure("Gagal membaca posisi awal dari server!")
        return
    
    start_x, start_y = int(pos_match.group(1)), int(pos_match.group(2))
    start_pos = (start_x, start_y)
    visited.add(start_pos)
    
    log.info(f"Titik awal terdeteksi di X:{start_x}, Y:{start_y}. Memulai pencarian DFS...")
    
    # Panggil explore dengan mengoper data layar 'out'
    explore(io, start_time, [start_pos], out)

if __name__ == "__main__":
    main()
