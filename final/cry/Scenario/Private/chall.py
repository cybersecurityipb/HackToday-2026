from Crypto.Util.number import getPrime
from Crypto.Cipher import AES
from Crypto.Util.Padding import pad
from hashlib import sha256
from secrets import randbelow
import os

def read_flag():
    flag = os.environ.get("GZCTF_FLAG")
    if flag:
        return flag.encode()

    # Local fallback only. The production flag is injected by GZCTF.
    return b"HackToday26{dummy_flag_for_testing}"


FLAG = read_flag()

class Prophet:
    def __init__(self):
        self.m = getPrime(48)
        self.a = randbelow(self.m - 2) + 2
        self.c = randbelow(self.m)
        self.state = randbelow(self.m)

    def future_sight(self):
        self.state = (self.a * self.state + self.c) % self.m
        return self.state

anna = Prophet()

MAX_VISIONS = 10

visions_seen = 0
future_sealed = False
reward = os.urandom(32).hex().encode()

iv = None
ct = None

def banner():
    print(r"""
[Main Scenario has been activated.]

[Attribute 'Prophet' has been activated.]
""")


def scenario():
    print(r"""
< MAIN SCENARIO - THE UNSEEN FUTURE >

CATEGORY : MAIN

DIFFICULTY : S+

CLEAR CONDITIONS :
Witness fragments of the future.

A future exists beyond the Prophet's sight.
Reach the unseen future and uncover
the revelation hidden within it.

The answer must be presented directly
to the Prophet.

DURATION : UNTIL THE FUTURE IS SEALED

REWARD : ■■■■

FAILURE : EXPELLED FROM THE SCENARIO

* THIS SCENARIO APPLIES [FUTURE SIGHT].

* ALL VISIONS OBSERVED IN THIS SCENARIO
  BELONG TO THE SAME WORLDLINE.
""")


def menu():
    print(r"""
1. Use Future Sight
2. See the Unseen Future
3. Challenge the Prophet
4. Leave
""")

banner()
scenario()

while True:
    menu()

    try:
        choice = int(input("> "))
    except ValueError:
        print("\n[Future Sight cannot be used this time.]\n")
        continue

    if choice == 1:
        if future_sealed:
            print("\n[The future has already been decided.]")
            print("[No more visions can be seen.]\n")
            continue

        remaining = MAX_VISIONS - visions_seen

        if remaining == 0:
            print("\n[Future Sight has reached its limit.]\n")
            continue

        print(f"\nYou may still witness {remaining} vision(s).")

        try:
            n = int(input("How many futures do you wish to see? > "))
        except ValueError:
            print("\n[Your vision becomes distorted.]\n")
            continue

        if n < 1:
            print("\n[You must look at least once.]\n")
            continue

        if n > remaining:
            print("\n[Future Sight cannot endure that many visions.]")
            print(f"[Only {remaining} vision(s) remain.]\n")
            continue

        print("\n[Skill 'Future Sight' has been activated.]\n")

        for _ in range(n):
            vision = anna.future_sight()
            visions_seen += 1

            print(f"Vision {visions_seen:02} : {vision}")

        print()

    elif choice == 2:
        if visions_seen < 6:
            print("\n[The fragments of the future are still insufficient.]")
            print("[Witness more visions before reaching beyond the Prophet's sight.]\n")
            continue

        if not future_sealed:
            secret = anna.future_sight()

            key = sha256(str(secret).encode()).digest()[:16]
            iv = os.urandom(16)

            cipher = AES.new(key, AES.MODE_CBC, iv)
            ct = cipher.encrypt(pad(reward, 16))

            future_sealed = True

        print(r"""
[The next page of the worldline cannot be observed.]

[The scenario reward has been concealed within that future.]
""")

        print("iv =", iv.hex())
        print("ct =", ct.hex())
        print()

    elif choice == 3:
        if not future_sealed:
            print("\n[The unseen future has not been revealed yet.]\n")
            continue

        print(r"""
[Scenario verification has begun.]

[Present the revelation hidden within the unseen future.]
""")

        guess = input("What future did you see? > ").strip().encode()

        if guess == reward:
            print(f"""
[Your prediction is correct.]

[You have reached a future that should never have existed.]

[Main Scenario has been cleared.]

The reward has been recalculated in 
recognition of an outstanding achievement.

[Your ■■■■ has been revealed.]

■■■■ : {FLAG.decode()}
""")
            break

        else:
            print(r"""
[Your prediction was wrong.]

The future you saw does not exist.
""")

    elif choice == 4:
        print("\n[You turn your eyes away from the future.]\n")
        break

    else:
        print("\n[That future does not exist.]\n")