import hashlib
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

# 1. Definisi Field Dasar GF(2^127)
R.<x> = GF(2)[]
F.<a> = GF(2**127, modulus=x^127 + x + 1)

def to_F(v):
    if isinstance(v, list):
        return matrix(F, [[to_F(x) for x in row] for row in v])
    return F([(v >> i) & 1 for i in range(127)])

def to_int(elm):
    coeffs = elm.polynomial().list()
    return sum(int(c) * (1 << i) for i, c in enumerate(coeffs))

# 2. Parsing Output 3x3 Terbaru
M_raw = [[1305122026, 774261655, 560083046], [21172265, 813014259, 1950466046], [739726087, 1987894162, 1890343553]]
H_raw = [[217108800, 764170335, 2086135911], [743295221, 1786203359, 1744084228], [80380503, 920669900, 1020330919]]
A_raw = [[156432614130619912757815424014668462833, 142110354960703032892529492846173532395, 121603558809124937129819456640165339194], [69618239029917991742636476852022668323, 8291632486500875210655334568852084919, 51239356850586946751316458309032647250], [93993612642725937020991306539945301828, 113476851200402327831520435978449688682, 98841138650605452144098601867977815310]]
B_raw = [[126708088580935607361898428542486361682, 152999255715243176370889178518786427528, 138976075143504339115275115056709437426], [157007677329186912775178223605968485789, 15151795317762202478313853284072190850, 69866028222424434215985622649354836337], [62167829706267938245205359041421173470, 168121518508086915100755357243107687789, 92393985365541267020281415805087331315]]
ct = bytes([93, 129, 80, 204, 79, 27, 242, 157, 228, 213, 4, 153, 79, 106, 198, 243, 237, 251, 8, 240, 82, 43, 59, 90, 82, 229, 41, 249, 170, 161, 254, 102, 19, 77, 161, 9, 125, 185, 206, 205, 189, 240, 179, 195, 39, 118, 118, 13, 106, 240, 17, 96, 26, 162, 151, 18, 140, 87, 238, 14, 223, 21, 94, 154, 61, 139, 120, 30, 218, 49, 173, 154, 172, 12, 162, 232, 32, 240, 100, 209, 183, 246, 89, 251, 2, 224, 198, 175, 172, 8, 90, 127, 19, 188, 117, 72])
iv = bytes([58, 31, 3, 28, 72, 236, 139, 121, 8, 137, 61, 79, 78, 213, 1, 172])

M = to_F(M_raw)
H = to_F(H_raw)
A = to_F(A_raw)
B = to_F(B_raw)

def psi(X):
    return matrix(X.parent().base_ring(), [[entry**4 for entry in row] for row in X])

def psi_iter(X, i):
    Y = X
    for _ in range(i % 127):
        Y = psi(Y)
    return Y

Hinv = H.inverse()
HM = H * M

# 3. Langkah 1: Isolasi Nilai r Menggunakan Determinan
det_M = M.determinant()
det_A = A.determinant()
r_found = None
for r in range(127):
    exp = (4^r - 1) // 3
    if det_M^exp == det_A:
        r_found = r
        print(f"[+] Found r = {r}")
        break

# 4. Konstruksi Matriks Komponen
CycleHinv = matrix.identity(F, 3)
for i in range(127):
    CycleHinv = CycleHinv * psi_iter(Hinv, i)

CycleHM = matrix.identity(F, 3)
for j in range(126, -1, -1):
    CycleHM = CycleHM * psi_iter(HM, j)

P_r = matrix.identity(F, 3)
for i in range(r_found):
    P_r = P_r * psi_iter(Hinv, i)

Q_r = matrix.identity(F, 3)
for j in range(r_found - 1, -1, -1):
    Q_r = Q_r * psi_iter(HM, j)

T_r = P_r * Q_r

# 5. Ekstensi Lapangan & Jordan Normal Form
E.<b> = F.extension(6)

U_E = matrix(E, CycleHinv)
V_E = matrix(E, CycleHM)
A_E = matrix(E, A)
T_r_E = matrix(E, T_r)

J_U, P_U = U_E.jordan_form(transformation=True)
J_V, P_V = V_E.jordan_form(transformation=True)

W = P_U.inverse() * A_E * P_V
Z = P_U.inverse() * T_r_E * P_V

# 6. Selesaikan Logaritma Diskrit untuk SEMUA Eigenvalue + CRT
rem_list = []
mod_list = []

for i in range(3):
    gamma_i = J_U[i, i] * J_V[i, i]
    delta_i = W[i, i] / Z[i, i]
    
    if gamma_i != 0 and delta_i != 0:
        ord_i = gamma_i.multiplicative_order()
        q_i = discrete_log(delta_i, gamma_i, ord_i)
        
        rem_list.append(int(q_i))
        mod_list.append(int(ord_i))
        print(f"[+] Component {i}: q_i = {q_i} (mod {ord_i})")

# Gabungkan sisa pembagian dengan CRT
q_mat = crt(rem_list, mod_list)
mod_total = lcm(mod_list)

print(f"[+] Reconstructed Matrix q = {q_mat} (mod {mod_total})")

# 7. Bentuk Kunci Privat Ekuivalen Matriks
m_priv_equiv = int(q_mat) * 127 + r_found
print(f"[+] Correct Equivalent m_priv = {m_priv_equiv}")

# 8. Fungsi rekonstruksi (ditulis ulang untuk SageMath Matrix)
def mat_power_sage(X, k):
    R_mat = matrix.identity(X.base_ring(), X.nrows())
    base = X
    while k > 0:
        if k & 1:
            R_mat = R_mat * base
        base = base * base
        k >>= 1
    return R_mat

def phi_power_sage(X, k, H_m, Hinv_m, CycleHinv_m):
    def cycle_h():
        prod = matrix.identity(X.base_ring(), X.nrows())
        for i in range(126, -1, -1):
            prod = prod * psi_iter(H_m, i)
        return prod

    def suffix_h(rr):
        prod = matrix.identity(X.base_ring(), X.nrows())
        for i in range(rr - 1, -1, -1):
            prod = prod * psi_iter(H_m, i)
        return prod

    q_k, r_k = divmod(k, 127)
    P_rk = matrix.identity(X.base_ring(), X.nrows())
    for i in range(r_k):
        P_rk = P_rk * psi_iter(Hinv_m, i)
    
    P = mat_power_sage(CycleHinv_m, q_k) * P_rk
    S = suffix_h(r_k) * mat_power_sage(cycle_h(), q_k)
    return P * psi_iter(X, k) * S

print("[*] Merekonstruksi Shared Secret...")
K_shared = phi_power_sage(B, m_priv_equiv, H, Hinv, CycleHinv) * A

# 9. Konversi kembali ke integer list & Dekripsi
K_shared_list = [[to_int(entry) for entry in row] for row in K_shared]

shared_secret = hashlib.sha256(str(K_shared_list).encode()).digest()
cipher = AES.new(shared_secret, AES.MODE_CBC, iv)

try:
    flag = unpad(cipher.decrypt(ct), 16).decode()
    print(f"\n[🎉] DEKRIPSI BERHASIL!")
    print(f"[+] FLAG: {flag}")
except ValueError:
    print("[-] Padding error: Kunci tidak cocok.")