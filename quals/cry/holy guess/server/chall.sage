import os
import socketserver

from Crypto.Util.number import getPrime
from sage.all import PolynomialRing, Zmod, set_random_seed

FLAG = os.environ.get("GZCTF_FLAG")
if not FLAG:
    raise RuntimeError("GZCTF_FLAG is not set")

# Do not keep the flag in the environment inherited by child processes.
os.environ.pop("GZCTF_FLAG", None)


class ChallengeHandler(socketserver.StreamRequestHandler):
    def send(self, msg=""):
        self.wfile.write((str(msg) + "\n").encode())
        self.wfile.flush()

    def prompt(self, msg="> "):
        self.wfile.write(msg.encode())
        self.wfile.flush()
        data = self.rfile.readline()
        if not data:
            raise EOFError
        return data.decode(errors="replace").rstrip("\r\n")

    def handle(self):
        try:
            # Forked children inherit PRNG state, so reseed Sage per session.
            set_random_seed(int.from_bytes(os.urandom(32), "big"))

            flag1 = FLAG[: len(FLAG) // 2]
            flag2 = FLAG[len(FLAG) // 2 :]

            self.send("Do you think math is just guessing? Try this.")
            self.send()

            p = getPrime(256)
            R = PolynomialRing(Zmod(p), 10, "x")
            f = R.random_element(degree=10, terms=5)

            for _ in range(8):
                try:
                    v = list(map(int, self.prompt().split(",")))
                except ValueError:
                    self.send("nope")
                    return

                if len(v) != 10:
                    self.send("nope")
                    return

                self.send(f(*v))

            self.send()
            self.send("Guess time!")

            try:
                guess_p = int(self.prompt())
            except ValueError:
                self.send("Bad guess")
                return

            if p == guess_p:
                self.send(f"Nice guess, hope this might help you: {flag1}")
            else:
                self.send("Bad guess")
                return

            if str(f) == self.prompt():
                self.send(f"Damn u're good, here's your reward: {flag2}")
            else:
                self.send("ups, maybe next time (?)")

        except (EOFError, BrokenPipeError, ConnectionResetError):
            return


class ChallengeServer(socketserver.ForkingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    max_children = 64
    block_on_close = False


if __name__ == "__main__":
    with ChallengeServer(("0.0.0.0", 5000), ChallengeHandler) as server:
        print("Holy Guess listening on 0.0.0.0:5000", flush=True)
        server.serve_forever()
