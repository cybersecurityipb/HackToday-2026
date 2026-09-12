import sys
import re
import hashlib
import base64
import time  # <-- TAMBAHAN: Import modul time
from pwn import *
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

# Tambah limit rekursi karena DFS labirin bisa sangat dalam
sys.setrecursionlimit(10000)

# ==========================================
# KONFIGURASI TARGET
# ==========================================
HOST = '127.0.0.1'
PORT = 6767

# Dictionary untuk arah mundur (backtrack)
OPPOSITE = {'W': 'S', 'S': 'W', 'A': 'D', 'D': 'A'}
visited = set()

def try_decrypt(pure_path, iv_b64, ct_b64):
    """
    Mencoba mendekripsi ciphertext menggunakan hash dari rute murni.
    """
    try:
        # 1. Buat Key (SHA-256 dari rute)
        key = hashlib.sha256(pure_path.encode()).digest()
        
        # 2. Decode Base64
        iv = base64.b64decode(iv_b64)
        ct = base64.b64decode(ct_b64)
        
        # 3. Dekripsi AES-CBC & Unpad
        cipher = AES.new(key, AES.MODE_CBC, iv)
        pt = unpad(cipher.decrypt(ct), AES.block_size)
        
        return pt.decode() # Mengembalikan teks asli jika berhasil
    except ValueError:
        # Jika ValueError (Padding error), berarti kunci salah
        return None
    except Exception as e:
        return None

def explore(io, start_time, current_path=""):
    """
    Fungsi DFS rekursif untuk menjelajahi labirin.
    """
    # 1. Baca layar terminal sampai muncul prompt input
    out = io.recvuntil(b"Pegerakan (W/A/S/D atau Q untuk quit):\n").decode()
    
    # 2. Cek apakah kita menginjak Pintu Keluar
    if "KAMU MENEMUKAN SEBUAH PINTU KELUAR!" in out:
        # Ekstrak IV dan FLAG menggunakan Regex
        iv = re.search(r"IV\s+:\s+(.+)", out).group(1).strip()
        ct = re.search(r"FLAG:\s+(.+)", out).group(1).strip()
        
        log.info(f"Pintu ditemukan di rute: {current_path}")
        
        # Coba buka brankasnya!
        flag = try_decrypt(current_path, iv, ct)
        
        if flag and "HackToday{" in flag:
            elapsed_time = time.time() - start_time  # <-- TAMBAHAN: Kalkulasi waktu
            
            log.success("="*50)
            log.success(f"BINGO! KUNCI BENAR!")
            log.success(f"Rute Valid : {current_path}")
            log.success(f"FLAG       : {flag}")
            log.success(f"WAKTU SOLVE: {elapsed_time:.2f} detik")  # <-- TAMBAHAN: Cetak waktu
            log.success("="*50)
            
            # Keluar dari game dengan anggun
            io.sendline(b"Q")
            sys.exit(0)
        else:
            log.warning("Kunci salah (Pintu jebakan). Melanjutkan eksplorasi...")

    # 3. Ekstrak koordinat X dan Y saat ini
    pos_match = re.search(r"Posisi X:(\d+), Y:(\d+)", out)
    if not pos_match:
        return # Safety fail
    
    x, y = int(pos_match.group(1)), int(pos_match.group(2))
    visited.add((x, y))
    
    # 4. Deteksi jalur mana yang bisa dilewati (bukan tembok)
    available_moves = []
    for d in ['W', 'A', 'S', 'D']:
        if f"[{d}] Jalan" in out:
            available_moves.append(d)
            
    # 5. Lakukan penjelajahan ke cabang yang belum pernah dikunjungi (DFS)
    for move in available_moves:
        nx, ny = x, y
        if move == 'W': ny -= 1
        elif move == 'S': ny += 1
        elif move == 'A': nx -= 1
        elif move == 'D': nx += 1
        
        if (nx, ny) not in visited:
            # MAJU: Kirim command ke server
            io.sendline(move.encode())
            
            # Rekursi: Jalankan fungsi ini lagi di koordinat baru, oper start_time
            explore(io, start_time, current_path + move)
            
            # MUNDUR (Backtrack)
            back_move = OPPOSITE[move]
            io.sendline(back_move.encode())
            
            # Baca output layar saat mundur
            io.recvuntil(b"Pegerakan (W/A/S/D atau Q untuk quit):\n")

def main():
    start_time = time.time()  # <-- TAMBAHAN: Mulai stopwatch
    log.info(f"Menghubungkan ke server {HOST}:{PORT}...")
    io = remote(HOST, PORT)
    
    # Memulai Bot DFS
    log.info("Memulai pencarian algoritma DFS secara online...")
    explore(io, start_time, "")

if __name__ == "__main__":
    main()
