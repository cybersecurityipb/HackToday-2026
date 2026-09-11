from Crypto.Util.number import getPrime

print("Do you think math is just guessing? Try this.\n")

with open("flag.txt") as f:
    flag = f.read().strip()
    flag1 = flag[:(len(flag)//2)]
    flag2 = flag[(len(flag)//2):]

p = getPrime(256)

R = PolynomialRing(Zmod(p), 10, "x")
f = R.random_element(degree=10, terms=5)

for _ in range(8):
    v = list(map(int, input("> ").split(",")))

    if len(v) != 10:
        raise SystemExit("nope")

    print(f(*v))

print("\nGuess time!")
try:
    guess_p = int(input("> "))
except ValueError:
    raise SystemExit("Bad guess")

if p == guess_p:
    print(f"Nice guess, hope this might help you: {flag1}")
else:
    raise SystemExit("Bad guess")

if str(f) == input("> "):
    print(f"Damn u're good, here's your reward: {flag2}")
else:
    print("ups, maybe next time (?)")
