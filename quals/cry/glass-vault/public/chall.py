import galois
import numpy as np
import random
from Crypto.Cipher import AES
from Crypto.Hash import SHA256
from Crypto.Util.Padding import pad

K = galois.GF(2**127)
LIMIT = 127
PRIV_BITS = 256 
N_DIM = 3       

flag = "HackToday26{redacted}"

def f(M):
    return M ** 4

def psi_iter(X, i):
    Y = X
    for _ in range(i % LIMIT):
        Y = psi(Y)
    return Y

def rand_matrix(n=N_DIM):
    return K(np.random.randint(0, 2**31, size=(n, n)))

def rand_invertible(n=N_DIM):
    while True:
        H = rand_matrix(n)
        try:
            np.linalg.inv(H)
            return H
        except np.linalg.LinAlgError:
            continue

def calc_L1(Hinv):
    n = Hinv.shape[0]
    prod = K(np.eye(n, dtype=int))
    for i in range(LIMIT):
        prod = prod @ psi_iter(Hinv, i)
    return prod

def cycle_hm(HM):
    n = HM.shape[0]
    prod = K(np.eye(n, dtype=int))
    for j in range(LIMIT - 1, -1, -1):
        prod = prod @ psi_iter(HM, j)
    return prod

def calc_L2(Hinv, r):
    n = Hinv.shape[0]
    prod = K(np.eye(n, dtype=int))
    for i in range(r):
        prod = prod @ psi_iter(Hinv, i)
    return prod

def remainder_hm(HM, r):
    n = HM.shape[0]
    prod = K(np.eye(n, dtype=int))
    for j in range(r - 1, -1, -1):
        prod = prod @ psi_iter(HM, j)
    return prod

def mat_power(X, k):
    n = X.shape[0]
    R = K(np.eye(n, dtype=int))
    base = X
    while k > 0:
        if k & 1:
            R = R @ base
        base = base @ base
        k >>= 1
    return R

def compute_public_key(m, Hinv, HM, CycleHinv, CycleHM):
    q, r = divmod(m, LIMIT)
    L = mat_power(CycleHinv, q) @ calc_L2(Hinv, r)
    R = remainder_hm(HM, r) @ mat_power(CycleHM, q)
    return L @ R

def phi_power(X, k, H, Hinv, CycleHinv):
    n = X.shape[0]
    def cycle_h():
        prod = K(np.eye(n, dtype=int))
        for i in range(LIMIT - 1, -1, -1):
            prod = prod @ psi_iter(H, i)
        return prod

    def suffix_h(rr):
        prod = K(np.eye(n, dtype=int))
        for i in range(rr - 1, -1, -1):
            prod = prod @ psi_iter(H, i)
        return prod

    q, r = divmod(k, LIMIT)
    P = mat_power(CycleHinv, q) @ calc_L2(Hinv, r)
    S = suffix_h(r) @ mat_power(cycle_h(), q)
    return P @ psi_iter(X, k) @ S

M = rand_matrix(N_DIM)
H = rand_invertible(N_DIM)
Hinv = np.linalg.inv(H)
HM = H @ M

CycleHinv = calc_L1(Hinv)
CycleHM = cycle_hm(HM)

m_priv = random.getrandbits(PRIV_BITS)
n_priv = random.getrandbits(PRIV_BITS)

A = compute_public_key(m_priv, Hinv, HM, CycleHinv, CycleHM)
B = compute_public_key(n_priv, Hinv, HM, CycleHinv, CycleHM)

K_shared = phi_power(B, m_priv, H, Hinv, CycleHinv) @ A

shared_secret = SHA256.new(str(K_shared.tolist()).encode()).digest()
iv = bytes(random.getrandbits(8) for _ in range(16))
cipher = AES.new(shared_secret, AES.MODE_CBC, iv)
ct = cipher.encrypt(pad(flag.encode(), 16))

print(2**127) 
print(M.tolist())
print(H.tolist())
print(A.tolist())
print(B.tolist())
print(list(ct))
print(list(iv))