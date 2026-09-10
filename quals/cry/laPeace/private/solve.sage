import hashlib
import ast

def load_data(filename):
    with open(filename, "r") as f:
        data = {}
        for line in f:
            if " = " in line:
                k, v = line.split(" = ", 1)
                k = k.strip(); v = v.strip()
                if k == "leaks": data[k] = ast.literal_eval(v)
                elif k == "ciphertext": data[k] = v.strip("'")
                else: data[k] = int(v)
    return data

# 1. Load Data
data = load_data("output.txt")
m = Integer(data['m'])
a = Integer(data['a'])
b = Integer(data['b'])
leaks = data['leaks']
ciphertext = bytes.fromhex(data['ciphertext'])
trunc_bits = data['trunc_bits']
shift = 2**trunc_bits
n = len(leaks)

# 2. Lattice State Recovery
K_vals = [0] * n
for i in range(1, n): K_vals[i] = (a * K_vals[i-1] + b) % m
Y = [(pow(a, i, m) * Integer(leaks[0]) * shift + K_vals[i] - Integer(leaks[i]) * shift) % m for i in range(n)]

L = Matrix(ZZ, n + 1, n + 1)
for i in range(n - 1):
    L[i, i] = m
    L[n - 1, i] = pow(a, i + 1, m)
L[n - 1, n - 1] = 1
L[n, n] = shift
for i in range(n - 1):
    L[n, i] = Y[i+1]

print("[*] Running LLL...")
res = L.LLL()

recovered_s_leak0 = None
for row in res:
    e0_cand = abs(Integer(row[n-1]))
    if e0_cand < shift:
        for sign in [1, -1]:
            s0_cand = (Integer(leaks[0]) * shift + (sign * e0_cand)) % m
            if ((a * s0_cand + b) % m) >> trunc_bits == leaks[1]:
                recovered_s_leak0 = s0_cand; break
    if recovered_s_leak0: break

if not recovered_s_leak0:
    print("[-] State recovery failed."); exit()

print(f"[+] Recovered State at Leak[0]: {recovered_s_leak0}")

# 3. Decryption Logic
a_inv = pow(a, -1, m)

def get_keystream_byte(s):
    # Pastikan str(int(s)) agar identik dengan generator Python
    h = hashlib.sha256(str(int(s)).encode()).digest()
    return int(h[0])

print(f"[*] Backtracking to find flag (Search range: {len(ciphertext) + 10} steps)...")

# Target prefix baru
TARGET_PREFIX = b"HackToday26{"

curr = recovered_s_leak0
# Kita harus mundur setidaknya sebanyak len(ciphertext) + 1
# untuk mencapai seed awal sebelum enkripsi dimulai.
for offset in range(1, len(ciphertext) + 20):
    # Mundur satu langkah
    curr = (a_inv * (curr - b)) % m
    
    temp_s = curr
    test_flag = bytearray()
    
    # Coba dekripsi asumsikan 'curr' adalah state SEBELUM byte pertama flag
    for i in range(len(ciphertext)):
        # Sesuai generator: s = advance(); hash(s)
        temp_s = (a * temp_s + b) % m
        k = get_keystream_byte(temp_s)
        
        # XOR menggunakan ^^ untuk SageMath (.sage)
        res_xor = int(ciphertext[i]) ^^ k 
        test_flag.append(res_xor & 0xFF)
        
    if TARGET_PREFIX in test_flag:
        print("\n" + "!"*50)
        print(f"[!!!] FLAG FOUND AT OFFSET {offset}")
        print(f"FLAG: {test_flag.decode(errors='ignore')}")
        print("!"*50)
        exit()

print("[-] Flag tidak ditemukan. Periksa kembali alur enkripsi atau range backtracking.")