import json
import hashlib

MASKS = (0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80,
         0x03, 0x05, 0x09, 0x11, 0x21, 0x41, 0x81, 0xA5)

SBOX = (
    0x63, 0x7C, 0x77, 0x7B, 0xF2, 0x6B, 0x6F, 0xC5, 0x30, 0x01, 0x67, 0x2B, 0xFE, 0xD7, 0xAB, 0x76,
    0xCA, 0x82, 0xC9, 0x7D, 0xFA, 0x59, 0x47, 0xF0, 0xAD, 0xD4, 0xA2, 0xAF, 0x9C, 0xA4, 0x72, 0xC0,
    0xB7, 0xFD, 0x93, 0x26, 0x36, 0x3F, 0xF7, 0xCC, 0x34, 0xA5, 0xE5, 0xF1, 0x71, 0xD8, 0x31, 0x15,
    0x04, 0xC7, 0x23, 0xC3, 0x18, 0x96, 0x05, 0x9A, 0x07, 0x12, 0x80, 0xE2, 0xEB, 0x27, 0xB2, 0x75,
    0x09, 0x83, 0x2C, 0x1A, 0x1B, 0x6E, 0x5A, 0xA0, 0x52, 0x3B, 0xD6, 0xB3, 0x29, 0xE3, 0x2F, 0x84,
    0x53, 0xD1, 0x00, 0xED, 0x20, 0xFC, 0xB1, 0x5B, 0x6A, 0xCB, 0xBE, 0x39, 0x4A, 0x4C, 0x58, 0xCF,
    0xD0, 0xEF, 0xAA, 0xFB, 0x43, 0x4D, 0x33, 0x85, 0x45, 0xF9, 0x02, 0x7F, 0x50, 0x3C, 0x9F, 0xA8,
    0x51, 0xA3, 0x40, 0x8F, 0x92, 0x9D, 0x38, 0xF5, 0xBC, 0xB6, 0xDA, 0x21, 0x10, 0xFF, 0xF3, 0xD2,
    0xCD, 0x0C, 0x13, 0xEC, 0x5F, 0x97, 0x44, 0x17, 0xC4, 0xA7, 0x7E, 0x3D, 0x64, 0x5D, 0x19, 0x73,
    0x60, 0x81, 0x4F, 0xDC, 0x22, 0x2A, 0x90, 0x88, 0x46, 0xEE, 0xB8, 0x14, 0xDE, 0x5E, 0x0B, 0xDB,
    0xE0, 0x32, 0x3A, 0x0A, 0x49, 0x06, 0x24, 0x5C, 0xC2, 0xD3, 0xAC, 0x62, 0x91, 0x95, 0xE4, 0x79,
    0xE7, 0xC8, 0x37, 0x6D, 0x8D, 0xD5, 0x4E, 0xA9, 0x6C, 0x56, 0xF4, 0xEA, 0x65, 0x7A, 0xAE, 0x08,
    0xBA, 0x78, 0x25, 0x2E, 0x1C, 0xA6, 0xB4, 0xC6, 0xE8, 0xDD, 0x74, 0x1F, 0x4B, 0xBD, 0x8B, 0x8A,
    0x70, 0x3E, 0xB5, 0x66, 0x48, 0x03, 0xF6, 0x0E, 0x61, 0x35, 0x57, 0xB9, 0x86, 0xC1, 0x1D, 0x9E,
    0xE1, 0xF8, 0x98, 0x11, 0x69, 0xD9, 0x8E, 0x94, 0x9B, 0x1E, 0x87, 0xE9, 0xCE, 0x55, 0x28, 0xDF,
    0x8C, 0xA1, 0x89, 0x0D, 0xBF, 0xE6, 0x42, 0x68, 0x41, 0x99, 0x2D, 0x0F, 0xB0, 0x54, 0xBB, 0x16
)

def analyze_matrix(M_rows, rows=254, cols=254):
    matrix = [[M_rows[r], 1 << r] for r in range(rows)]
    pivots, free_vars = [], []
    row_idx = 0
    for c in range(cols):
        pivot_r = -1
        for r in range(row_idx, rows):
            if (matrix[r][0] >> c) & 1:
                pivot_r = r
                break
        if pivot_r != -1:
            matrix[row_idx], matrix[pivot_r] = matrix[pivot_r], matrix[row_idx]
            for r in range(rows):
                if r != row_idx and ((matrix[r][0] >> c) & 1):
                    matrix[r][0] ^= matrix[row_idx][0]
                    matrix[r][1] ^= matrix[row_idx][1]
            pivots.append(c)
            row_idx += 1
        else:
            free_vars.append(c)
    
    W = [matrix[r][1] for r in range(rows)]
    null_space = []
    for free_c in free_vars:
        basis_vec = (1 << free_c)
        for r in range(row_idx):
            if (matrix[r][0] >> free_c) & 1:
                basis_vec |= (1 << pivots[r])
        null_space.append(basis_vec)
    return W, pivots, row_idx, null_space

quad_pairs = [(m, n) for m in range(22) for n in range(m + 1, 22)]

def get_quad_matrix(w):
    S = [0] * 22
    for idx, (m, n) in enumerate(quad_pairs):
        col = 23 + idx
        if (w >> col) & 1:
            S[m] |= (1 << n)
            S[n] |= (1 << m)
    return S

def rank_gf2(S, size=22):
    matrix = list(S)
    rank = 0
    for c in range(size):
        pivot = -1
        for r in range(rank, size):
            if (matrix[r] >> c) & 1:
                pivot = r
                break
        if pivot != -1:
            matrix[rank], matrix[pivot] = matrix[pivot], matrix[rank]
            for r in range(size):
                if r != rank and ((matrix[r] >> c) & 1):
                    matrix[r] ^= matrix[rank]
            rank += 1
    return rank

def check_solution(part_sol, null_space):
    N = len(null_space)
    for val in range(1 << N):
        w = part_sol
        for bit in range(N):
            if (val >> bit) & 1:
                w ^= null_space[bit]
        if rank_gf2(get_quad_matrix(w)) <= 2:
            return True
    return False

def main():
    with open("output.json", "r") as f:
        data = json.load(f)
        
    plaintexts = [bytes.fromhex(pt) for pt in data["plaintexts"]]
    traces_hex = data["traces"]
    
    trace_chunks = []
    for r in range(254):
        packed = bytes.fromhex(traces_hex[r])
        bits = []
        for b in packed:
            for i in range(7, -1, -1):
                bits.append((b >> i) & 1)
        trace_chunks.append([bits[j*22:(j+1)*22] for j in range(16)])
        
    recovered_key = [None] * 16
    
    for j in range(16):
        M_j = []
        for r in range(254):
            y = trace_chunks[r][j]
            row, col = 1, 1
            for m in range(22):
                if y[m]: row |= (1 << col)
                col += 1
            for m in range(22):
                for n in range(m + 1, 22):
                    if y[m] and y[n]: row |= (1 << col)
                    col += 1
            M_j.append(row)
            
        W, pivots, row_idx, null_space = analyze_matrix(M_j)
        
        found = False
        for i in range(16):
            if recovered_key[i] is not None:
                continue
            for k in range(256):
                T_int = 0
                for r in range(254):
                    if (SBOX[plaintexts[r][i] ^ k] & MASKS[i]).bit_count() & 1:
                        T_int |= (1 << r)
                        
                T_prime = 0
                for r in range(254):
                    if (W[r] & T_int).bit_count() & 1:
                        T_prime |= (1 << r)
                        
                consistent = True
                for r in range(row_idx, 254):
                    if (T_prime >> r) & 1:
                        consistent = False
                        break
                        
                if consistent:
                    part_sol = 0
                    for r in range(row_idx):
                        if (T_prime >> r) & 1:
                            part_sol |= (1 << pivots[r])
                            
                    if check_solution(part_sol, null_space):
                        print(f"Matched Window {i:02d}: Key Byte = {hex(k)}")
                        recovered_key[i] = k
                        found = True
                        break
            if found:
                break
                
    key_bytes = bytes(recovered_key)
    print("\nRecovered Key:", key_bytes.hex())
    
    nonce = bytes.fromhex(data["nonce"])
    enc_flag = bytes.fromhex(data["encrypted_flag"])
    
    stream = hashlib.shake_256(b"SBlackBox/flag/v1\0" + key_bytes + nonce).digest(len(enc_flag))
    flag = bytes(f ^ s for f, s in zip(enc_flag, stream))
    print("\nFlag:", flag.decode())

if __name__ == "__main__":
    main()
