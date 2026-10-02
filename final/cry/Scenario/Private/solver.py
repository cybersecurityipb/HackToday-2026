from pwn import *
from math import gcd
from hashlib import sha256
from sympy import factorint
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad
import re

context.log_level = "error"

HOST = "103.160.213.168"
PORT = 33551

# if args.REMOTE:
#     io = remote(HOST, PORT)
# else:
#     io = process(["python3", "chall.py"])

io = remote(HOST, PORT)

print(HOST)
print(PORT)

def choose(x):
    io.sendlineafter(b"> ", str(x).encode())


def get_visions(n):
    xs = []

    while len(xs) < n:
        line = io.recvline(timeout=5)

        if not line:
            print("Failed: timeout / EOF while reading visions")
            exit()

        s = line.decode(errors="ignore").strip()

        match = re.search(r"Vision\s*\d+\s*:\s*(\d+)", s, re.I)

        if match:
            xs.append(int(match.group(1)))

    return xs


def recover_lcg(xs):
    diffs = []

    for i in range(len(xs) - 1):
        diffs.append(xs[i + 1] - xs[i])

    multiples = []

    for i in range(len(diffs) - 2):
        value = diffs[i + 2] * diffs[i] - diffs[i + 1] ** 2
        multiples.append(value)

    g = 0

    for u in multiples:
        if u != 0:
            g = gcd(g, abs(u))

    if g == 0:
        print("Failed: GCD is zero")
        exit()

    factors = factorint(g)

    candidates = []

    for p in factors:
        if p.bit_length() == 48 and p > max(xs):
            candidates.append(int(p))

    if not candidates:
        print("Failed: could not find modulus")
        exit()

    for m in candidates:
        for i in range(len(xs) - 2):
            denominator = (xs[i + 1] - xs[i]) % m

            if denominator == 0:
                continue

            try:
                inv = pow(denominator, -1, m)
            except ValueError:
                continue

            a = ((xs[i + 2] - xs[i + 1]) * inv) % m
            c = (xs[i + 1] - a * xs[i]) % m

            valid = True

            for j in range(len(xs) - 1):
                if (a * xs[j] + c) % m != xs[j + 1]:
                    valid = False
                    break

            if valid:
                return m, a, c

    print("Failed: could not recover LCG parameters")
    exit()


# Menu 1: ambil vision
choose(1)

# Request 10 visions
io.sendlineafter(b"> ", b"10")

xs = get_visions(10)

m, a, c = recover_lcg(xs)

secret = (a * xs[-1] + c) % m

print(f"visions = {xs}")
print(f"m = {m}")
print(f"a = {a}")
print(f"c = {c}")
print(f"secret = {secret}")

# Menu 2: ambil encrypted reward
choose(2)

io.recvuntil(b"iv = ")
iv = bytes.fromhex(io.recvline().decode().strip())

io.recvuntil(b"ct = ")
ct = bytes.fromhex(io.recvline().decode().strip())

key = sha256(str(secret).encode()).digest()[:16]

cipher = AES.new(key, AES.MODE_CBC, iv)
reward = unpad(cipher.decrypt(ct), 16)

print(f"reward = {reward.decode(errors='ignore')}")

choose(3)

io.sendlineafter(b"What future did you see? > ", reward)

result = io.recvall()
print(result.decode(errors="ignore"))