import os
import random
import socketserver
from math import gcd

from Crypto.Util.number import bytes_to_long, inverse, long_to_bytes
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
        z = pow(self.beta, self.l, self.n2)
        m = (s * inverse(z, self.n2) - k) % self.n2
        return long_to_bytes(m)


def read_flag():
    return os.environ.get(
        "GZCTF_FLAG",
        "HackToday26{dummy_flag_for_testing}",
    ).encode()


FLAG = read_flag()


class ChallengeHandler(socketserver.StreamRequestHandler):
    def handle(self):
        bob = AECF()
        enc_flag = bob.encrypt_and_sign(FLAG)
        assert bob.decrypt_and_verify(*enc_flag) == FLAG

        self.wfile.write(f"Ciphertext: {enc_flag}\n".encode())
        self.wfile.write(f"Bob pub key: {bob.pub_key()}\n".encode())
        self.wfile.flush()


class ChallengeServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    with ChallengeServer(("0.0.0.0", 5000), ChallengeHandler) as server:
        server.serve_forever()
