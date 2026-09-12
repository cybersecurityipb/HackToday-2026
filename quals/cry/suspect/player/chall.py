import random
import os
from Crypto.Util.number import *
from math import gcd
from secret import P, Q, G, L

class AECF:
    def __init__(self):
        p = P
        q = Q
        n = p * q

        self.n2 = n**2
        self.tot = n * (p - 1) * (q - 1)
        self.e = 65537
        self.d = pow(self.e, -1, self.tot)

        self.g = G
        self.l = L
        self.beta = pow(self.g, self.l, self.n2)

    def pub_key(self):
        return (self.n2, self.e, self.g, self.beta)

    def encrypt_and_sign(self, pt):
        m = bytes_to_long(pt)

        while True:
            k = random.randrange(2, self.n2 - 1)
            if gcd(k, self.n2) == 1:
                break

        r = pow(k, self.e, self.n2)
        s = (m + k) * pow(self.beta, self.l, self.n2) % self.n2

        return r, s

    def decrypt_and_verify(self, r, s):
        k = pow(r, self.d, self.n2)
        Z = pow(self.beta, self.l, self.n2)
        m = (s * inverse(Z, self.n2) - k) % self.n2
        return long_to_bytes(m)

def read_flag():
    flag_file = os.environ.get("FLAG_FILE")
    if not flag_file:
        return b"HackToday26{dummy_flag_for_testing}"
    with open(flag_file, "rb") as f:
        flag = f.read().strip()
    if not flag:
        raise RuntimeError("dynamic flag file is empty")
    return flag

FLAG = read_flag()
bob = AECF()

enc_flag = bob.encrypt_and_sign(FLAG)
assert bob.decrypt_and_verify(*enc_flag) == FLAG

print("Ciphertext:", enc_flag)
print("Bob pub key:", bob.pub_key())
