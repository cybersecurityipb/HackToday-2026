import os
import hashlib
from secrets import randbits
from sympy import nextprime

# FLAG rahasia
FLAG = b"HackToday26{aduh_m44f_k4l0_g4mp4ng_4w4k_g4_d4p3t_KI_s3m_1n1}"


MOD_BITS = 384
TRUNC_BITS = 240 

class Gen:
    def __init__(self, seed, a, b, m):
        self.state = seed % m
        self.a = a
        self.b = b
        self.m = m

    def advance(self):
        self.state = (self.a * self.state + self.b) % self.m
        return self.state

    def next_leak(self):
        # Kembalikan hanya bit bagian atas (High Bits)
        return self.advance() >> TRUNC_BITS

    def keystream_byte(self):
        # Menggunakan seluruh state untuk keamanan keystream
        s = self.advance()
        h = hashlib.sha256(str(s).encode()).digest()
        return h[0]

def generate():
    m = nextprime(randbits(MOD_BITS))
    a = randbits(MOD_BITS) % m
    b = randbits(MOD_BITS) % m
    seed = randbits(MOD_BITS) % m

    gen = Gen(seed, a, b, m)

    # 1. Enkripsi Flag
    ciphertext = bytes(f ^ gen.keystream_byte() for f in FLAG)

    # 2. Berikan 10 leak berurutan setelah enkripsi selesai
    leaks = [gen.next_leak() for _ in range(10)]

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