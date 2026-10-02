#!/usr/bin/env python3

from hashlib import sha256
from math import gcd
from pwn import remote, process
from sympy.ntheory.modular import crt

p = 14841476269619
N = p + 1

L = (p.bit_length() + 7) // 8

ORDER1 = 1064532
ORDER2 = 1072445

T1 = 4652738919890
T2 = 5991673123996

def mul(z, w):
    a, b = z
    c, d = w

    return (
        (a * c - b * d) % p,
        (a * d + b * c) % p,
    )

def power(z, n):
    r = (1, 0)

    while n:
        if n & 1:
            r = mul(r, z)

        z = mul(z, z)
        n >>= 1

    return r

def norm(z):
    a, b = z
    return (a * a + b * b) % p

def g(t):
    t %= p

    d = pow(1 + t * t, -1, p)

    return (
        (1 - t * t) * d % p,
        2 * t * d % p,
    )

def H(z):
    a, b = z

    data = (
        a.to_bytes(L, "big")
        + b.to_bytes(L, "big")
    )

    return sha256(data).hexdigest()

def recover_mod(base, order, target_hash):
    cur = (1, 0)

    for k in range(order):
        if H(cur) == target_hash:
            return k

        cur = mul(cur, base)

    raise ValueError("discrete log not found")


def solve_hashes(h1, h2):
    base1 = g(T1)
    base2 = g(T2)

    print("[*] recovering x mod", ORDER1)
    r1 = recover_mod(base1, ORDER1, h1)
    print("[+] x mod ORDER1 =", r1)

    print("[*] recovering x mod", ORDER2)
    r2 = recover_mod(base2, ORDER2, h2)
    print("[+] x mod ORDER2 =", r2)

    assert gcd(ORDER1, ORDER2) == 1

    x = int(crt(
        [ORDER1, ORDER2],
        [r1, r2]
    )[0])

    assert 0 <= x < (1 << 40)

    return x

def remote_solve(host, port):
    # io = process(["python3", "server.py"])
    io = remote(host, port)

    io.sendlineafter(b"t = ", str(T1).encode())
    h1 = io.recvline().strip().decode()

    print("[+] hash 1:", h1)

    io.sendlineafter(b"t = ", str(T2).encode())
    h2 = io.recvline().strip().decode()

    print("[+] hash 2:", h2)

    x = solve_hashes(h1, h2)

    print("[+] x =", x)

    io.sendlineafter(b"x = ", str(x).encode())

    result = io.recvall()
    print(result.decode(errors="ignore"))


if __name__ == "__main__":
    # GANTI
    HOST = "103.160.213.168"
    PORT = 33557

    remote_solve(HOST, PORT)