#!/usr/bin/env python3
import os, sys
from Crypto.Cipher import AES

KEY  = os.urandom(16)
FLAG = open("flag.txt").read().strip()

def pad(b):
    return b + b"." * (-len(b) % 16)

def encrypt(pt):
    iv = os.urandom(16)
    c = AES.new(KEY, AES.MODE_CFB, iv=iv, segment_size=128)
    return iv + c.encrypt(pad(pt))

def decrypt(tok):
    iv, ct = tok[:16], tok[16:]
    c = AES.new(KEY, AES.MODE_CFB, iv=iv, segment_size=128)
    return c.decrypt(ct)

def parse(pt):
    d = {}
    for f in pt.split(b";"):
        if b"=" in f:
            k, v = f.split(b"=", 1)
            d.setdefault(k, v)
    return d

def main():
    print("=== The Weeknd After Hours Til Dawn ===")
    while True:
        print("1) Register\n2) Enter venue\n3) Exit")
        ch = input("> ").strip()
        if ch == "1":
            name = input("name: ").strip().encode()
            if not name or b";" in name or b"=" in name or len(name) > 40:
                print("invalid name"); continue
            pt = b"user=" + name + b";role=guest;note=welcome"
            print("token:", encrypt(pt).hex())
        elif ch == "2":
            try:
                tok = bytes.fromhex(input("token: ").strip())
                if len(tok) < 32 or len(tok) % 16: raise ValueError
                d = parse(decrypt(tok))
            except Exception:
                print("bad token"); continue
            if d.get(b"role") == b"admin":
                print("Gate's open! Enjoy the concert.", FLAG)
            else:
                print("Access denied. Go home,", d.get(b"user", b"?").decode("latin-1"))
        else:
            print("Goodbye!")
            break

if __name__ == "__main__":
    main()
