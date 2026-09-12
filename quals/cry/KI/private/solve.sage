import hashlib
import ast
import time

def load_data(filename):
    data = {}
    with open(filename, "r") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if " = " in line:
                k, v = line.split(" = ", 1)
                k = k.strip(); v = v.strip()
                if k == "ciphertext":
                    data[k] = v.strip("'\"")
                elif k == "leaks":
                    data[k] = ast.literal_eval(v)
                else:
                    data[k] = int(v)
    return data

data = load_data("output.txt")
m = Integer(data['m'])
a = Integer(data['a'])
b = Integer(data['b'])
scrambled_leaks = data['leaks']
ciphertext = bytes.fromhex(data['ciphertext'])
trunc_bits = data['trunc_bits']
shift = 2**trunc_bits
n = len(scrambled_leaks)

print(f"[*] Loaded challenge: m is {m.nbits()} bits, {n} leaks, trunc_bits = {trunc_bits}")
t0 = time.time()

# 1. Unscramble Leaks
# Operasi scramble pada high bits diinversi secara deterministik menggunakan bit-parallel XOR-shift:
def invert_xor_shift(val, k, bits=144):
    s = k
    while s < bits:
        val = val ^^ (val >> s)
        s *= 2
    return val

def unscramble_leak(leak):
    val = Integer(leak)
    val = invert_xor_shift(val, 67, 144)
    val = invert_xor_shift(val, 31, 144)
    val = invert_xor_shift(val, 17, 144)
    return val

# Self-test unscramble function
_test_x = Integer(0xdeadbeefc001cafe1337133713371337deadbeefc001cafe1337133713371337deadbeefc001cafe1337133713371337 % m)
_t_s = _test_x
_t_s = _t_s ^^ (_t_s >> 17)
_t_s = _t_s ^^ (_t_s >> 31)
_t_s = _t_s ^^ (_t_s >> 67)
_leak_t = _t_s >> trunc_bits
assert unscramble_leak(_leak_t) == (_test_x >> trunc_bits), "Unscramble self-test failed!"

leaks = [unscramble_leak(l) for l in scrambled_leaks]
print(f"[+] Successfully unscrambled {n} leak samples!")

# 2. Lattice State Recovery (Truncated LCG via Centered Kannan Embedding)
M = shift // 2
K_vals = [0] * n
for i in range(1, n):
    K_vals[i] = (a * K_vals[i - 1] + b) % m

Y = [(pow(a, i, m) * (Integer(leaks[0]) * shift + M) + K_vals[i] - (Integer(leaks[i]) * shift + M)) % m for i in range(n)]

L = Matrix(ZZ, n + 1, n + 1)
for i in range(n - 1):
    L[i, i] = m
    L[n - 1, i] = pow(a, i + 1, m)
L[n - 1, n - 1] = 1
L[n, n] = M
for i in range(n - 1):
    L[n, i] = Y[i + 1]

print(f"[*] Running LLL on {n + 1}x{n + 1} lattice...")
t_lll_start = time.time()
res = L.LLL()
t_lll_end = time.time()
print(f"[+] LLL completed in {t_lll_end - t_lll_start:.3f}s!")

recovered_s0 = None
for row in res:
    for sign in [1, -1]:
        delta0 = sign * Integer(row[n - 1])
        e0_cand = delta0 + M
        if 0 <= e0_cand < shift:
            s0_cand = (Integer(leaks[0]) * shift + e0_cand) % m
            if ((a * s0_cand + b) % m) >> trunc_bits == leaks[1]:
                if ((pow(a, 2, m) * s0_cand + a * b + b) % m) >> trunc_bits == leaks[2]:
                    recovered_s0 = s0_cand
                    break
    if recovered_s0:
        break

# Fallback: juga cek uncentered
if not recovered_s0:
    for row in res:
        for sign in [1, -1]:
            e0_cand = sign * Integer(row[n - 1])
            if 0 <= e0_cand < shift:
                s0_cand = (Integer(leaks[0]) * shift + e0_cand) % m
                if ((a * s0_cand + b) % m) >> trunc_bits == leaks[1]:
                    recovered_s0 = s0_cand
                    break
        if recovered_s0:
            break

if not recovered_s0:
    print("[-] State recovery failed!")
    exit(1)

print(f"[+] Recovered s0 at leak[0]: {recovered_s0}")

# 3. Backtracking & Flag Decryption
a_inv = inverse_mod(a, m)

def get_keystream_byte(s):
    h = hashlib.sha256(str(int(s)).encode()).digest()
    return int(h[0])

TARGET_PREFIX = b"HackToday26{"
flag_found = None

curr = recovered_s0
for offset in range(1, len(ciphertext) + 20):
    curr = (a_inv * (curr - b)) % m
    test_s = curr
    test_flag = bytearray()
    for c in ciphertext:
        test_s = (a * test_s + b) % m
        k = get_keystream_byte(test_s)
        test_flag.append(int(c) ^^ k)
    if TARGET_PREFIX in test_flag:
        flag_found = bytes(test_flag)
        print(f"[+] Flag found at offset {offset}!")
        break

t1 = time.time()
print("\n" + "!" * 50)
print(f"[+] Solved in {t1 - t0:.2f}s!")
if flag_found:
    print(f"FLAG: {flag_found.decode(errors='ignore')}")
else:
    print("[-] Flag decoding failed with recovered parameters.")
print("!" * 50)