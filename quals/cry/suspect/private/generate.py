import random
from Crypto.Util.number import *
from math import gcd
from pathlib import Path
from sympy import isprime, nextprime

BITS = 512
SMALL = 26
BIG = 30

def crt_pair(a1, m1, a2, m2):
    t = ((a2 - a1) * pow(m1, -1, m2)) % m2
    return (a1 + m1 * t) % (m1 * m2)

def add_factor(fac, p):
    fac[p] = fac.get(p, 0) + 1

def gen_smooth_prime():
    while True:
        m = 2
        fac = {2: 1}

        while m.bit_length() < BITS - BIG:
            f = getPrime(random.randrange(SMALL, BIG + 1))
            m *= f
            add_factor(fac, f)

        for _ in range(2000):
            need = BITS - m.bit_length() + 1
            if need < 2:
                break

            f = getPrime(need)
            candidate = m * f
            p = candidate + 1

            if p.bit_length() == BITS and isprime(p):
                add_factor(fac, f)
                return p, fac

def gen_close_prime(p):
    q = int(nextprime(p))
    while q == p:
        q = int(nextprime(q))
    return q

def primitive_root_mod_p(p, fac):
    while True:
        a = random.randrange(2, p - 1)
        if gcd(a, p) != 1:
            continue
        if all(pow(a, (p - 1) // r, p) != 1 for r in fac):
            return a

def gen_g(p, q, fac):
    p2 = p * p
    q2 = q * q

    a = primitive_root_mod_p(p, fac)
    if pow(a, p - 1, p2) == 1:
        a += p

    gp = pow(a, p, p2)
    return crt_pair(gp, p2, 1, q2)

def main():
    while True:
        p, fac = gen_smooth_prime()
        q = gen_close_prime(p)
        n = p * q
        tot = n * (p - 1) * (q - 1)
        if gcd(65537, tot) == 1:
            break

    g = gen_g(p, q, fac)

    while True:
        l = random.randrange(2, p - 1)
        if gcd(l, p - 1) == 1:
            break

    text = "\n".join([
        f"P = {p}",
        f"Q = {q}",
        f"G = {g}",
        f"L = {l}",
        "",
    ])

    Path("secret.py").write_text(text)
    print("secret.py generated")
    print("p - 1 factor sizes:", sorted(v.bit_length() for v in fac))

if __name__ == "__main__":
    main()
