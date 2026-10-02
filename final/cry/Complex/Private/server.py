#!/usr/bin/env python3
import secrets
import os
from hashlib import sha256

p = 14841476269619
x = secrets.randbelow(1 << 40)
L = (p.bit_length() + 7) // 8

FLAG = os.environ.get("GZCTF_FLAG")
if not FLAG:
    FLAG = "HackToday26{l0ng_l1v3_c0mpl3x_numb3rs_TestTeamHash}"

def mul(z, w):
    a, b = z
    c, d = w
    return ((a*c - b*d) % p, (a*d + b*c) % p)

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
    return (a*a + b*b) % p

def g(t):
    t %= p
    d = pow(1 + t*t, -1, p)
    base = ((1 - t*t) * d % p, 2*t*d % p)
    assert norm(base) == 1
    return base

def H(z):
    a, b = z
    data = a.to_bytes(L, "big") + b.to_bytes(L, "big")
    return sha256(data).hexdigest()

def main():
    print("=== Complex Circle ===")
    print(f"p = {p}")
    print("The secret x is a 40-bit integer.")
    print("You have exactly 2 queries.")
    print("Send 'guess' to submit your answer, or provide a value for t.\n")

    for _ in range(2):
        s = input("t = ").strip()
        if s.lower() == "guess":
            break

        try:
            t = int(s, 0)
        except ValueError:
            print("invalid input")
            continue

        print(H(power(g(t), x)))

    print("\n--- Time to guess ---")
    try:
        guess = int(input("x = ").strip(), 0)
        if guess == x:
            print(f"Correct! Here is your flag: {FLAG}")
        else:
            print("nope.")
    except ValueError:
        print("invalid input")

if __name__ == "__main__":
    main()