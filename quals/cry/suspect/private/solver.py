import os
os.environ.setdefault("XDG_CACHE_HOME", os.getcwd())

from pwn import *
from Crypto.Util.number import *
from math import isqrt
from sympy import factorint
import sys

def fermat(n):
    a = isqrt(n)
    if a * a < n:
        a += 1

    while True:
        b2 = a * a - n
        b = isqrt(b2)
        if b * b == b2:
            return a - b, a + b
        a += 1

def crt_pair(a1, m1, a2, m2):
    t = ((a2 - a1) * pow(m1, -1, m2)) % m2
    return (a1 + m1 * t) % (m1 * m2), m1 * m2

def bsgs(g, h, mod, order):
    m = isqrt(order) + 1
    table = {}

    x = 1
    for j in range(m):
        table[x] = j
        x = x * g % mod

    factor = pow(pow(g, m, mod), -1, mod)
    y = h
    for i in range(m + 1):
        if y in table:
            return i * m + table[y]
        y = y * factor % mod

    raise ValueError("log not found")

def get_order(g, mod, guess):
    fac = factorint(guess)
    order = guess

    for p, e in fac.items():
        for _ in range(e):
            if order % p == 0 and pow(g, order // p, mod) == 1:
                order //= p
            else:
                break

    return order, factorint(order)

def dlog_smooth(g, h, mod, order, fac):
    ans = 0
    ans_mod = 1

    for p, e in fac.items():
        pe = p**e
        gg = pow(g, order // pe, mod)
        hh = pow(h, order // pe, mod)
        x = bsgs(gg, hh, mod, pe)
        ans, ans_mod = crt_pair(ans, ans_mod, x, pe)

    return ans

# r = process(['python3', 'chall.py'])
r = remote("103.160.213.168", 32877)

r.recvuntil(b"Ciphertext: ")
enc_r, enc_s = eval(r.recvline().strip())

r.recvuntil(b"key: ")
n2, e, g, beta = eval(r.recvline().strip())

n = isqrt(n2)
p, q = fermat(n)

tot = n * (p - 1) * (q - 1)
d = pow(e, -1, tot)

k = pow(enc_r, d, n2)

if pow(g, p - 1, n2) == 1:
    order_guess = p - 1
elif pow(g, q - 1, n2) == 1:
    order_guess = q - 1
else:
    order_guess = (p - 1) * (q - 1)

order, fac = get_order(g, n2, order_guess)
l = dlog_smooth(g, beta, n2, order, fac)
Z = pow(beta, l, n2)

flag = (enc_s * inverse(Z, n2) - k) % n2
print(long_to_bytes(flag).decode())
