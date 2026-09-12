import os
import random
import hashlib

FLAG = b"HackToday26{aduh_m44f_k4l0_g4mp4ng_4w4k_g4_d4p3t_KI_s3m_1n1}"

MOD_BITS = 384
TRUNC_BITS = 240
NUM_LEAKS = 30

def is_prime(n, k=25):
    if n < 2:
        return False
    if n in (2, 3):
        return True
    if n % 2 == 0:
        return False
    r, s = 0, n - 1
    while s % 2 == 0:
        r += 1
        s //= 2
    for _ in range(k):
        a = random.randrange(2, n - 1)
        x = pow(a, s, n)
        if x == 1 or x == n - 1:
            continue
        for _ in range(r - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True

def get_prime(bits):
    while True:
        p = random.getrandbits(bits) | (1 << (bits - 1)) | 1
        if is_prime(p):
            return p

class G:
    def __init__(self, seed, a, b, m):
        self.state = seed % m
        self.a = a
        self.b = b
        self.m = m

    def advance(self):
        self.state = (self.a * self.state + self.b) % self.m
        return self.state

    def scramble(self, x):
        # Permutasi non-aljabar (XOR-shift multi-stage)
        x ^= (x >> 17)
        x ^= (x >> 31)
        x ^= (x >> 67)
        return x

    def next_leak(self):
        s = self.advance()
        # Bocorkan 144-bit teratas setelah di-scramble
        return self.scramble(s) >> TRUNC_BITS

    def keystream_byte(self):
        s = self.advance()
        h = hashlib.sha256(str(s).encode()).digest()
        return h[0]

def generate():
    m = get_prime(MOD_BITS)
    a = random.getrandbits(MOD_BITS) % m
    b = random.getrandbits(MOD_BITS) % m
    seed = random.getrandbits(MOD_BITS) % m

    portal = G(seed, a, b, m)

    # 1. Enkripsi Flag
    ciphertext = bytes(f ^ portal.keystream_byte() for f in FLAG)

    # 2. Berikan 30 leak berurutan setelah enkripsi selesai
    leaks = [portal.next_leak() for _ in range(NUM_LEAKS)]

    with open("output.txt", "w") as f:
        f.write(f"m = {m}\n")
        f.write(f"a = {a}\n")
        f.write(f"b = {b}\n")
        f.write(f"trunc_bits = {TRUNC_BITS}\n")
        f.write(f"leaks = {leaks}\n")
        f.write(f"ciphertext = '{ciphertext.hex()}'\n")

    print("[+] challenge generated in output.txt")

if __name__ == "__main__":
    generate()