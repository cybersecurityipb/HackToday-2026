import json
import os
import sys

from sage.all import GF, Matrix, PolynomialRing, Subsets, ZZ, Zmod, gcd, prod, vector
from pwn import *

PROBES = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 2, 3, 2, 3, 1, 1, 3, 3],
    [2, 2, 2, 3, 1, 2, 2, 2, 2, 2],
    [2, 2, 2, 3, 1, 2, 1, 3, 3, 3],
    [2, 3, 2, 2, 1, 3, 2, 2, 3, 1],
    [2, 2, 3, 3, 3, 1, 2, 2, 2, 2],
    [2, 2, 3, 1, 3, 2, 1, 2, 2, 1],
    [2, 3, 2, 1, 1, 1, 2, 3, 3, 2],
]

def compositions(total, parts, prefix=()):
    if parts == 1:
        yield prefix + (total,)
        return
    for value in range(total + 1):
        yield from compositions(total - value, parts - 1, prefix + (value,))

def signature(exponents):
    return tuple(
        prod(base**exponent for base, exponent in zip(probe, exponents))
        for probe in PROBES
    )

def recover(outputs):
    output_vector = vector(ZZ, outputs)
    relation_lattice = Matrix(ZZ, [outputs]).right_kernel().basis_matrix().LLL()
    relations = relation_lattice[:2]

    candidates = []
    for degree in range(11):
        for exponents in compositions(degree, 10):
            column = vector(ZZ, signature(exponents))
            if all(row * column == 0 for row in relations.rows()):
                candidates.append(exponents)
    if len(candidates) != 5:
        raise ValueError(f"expected five monomials, found {len(candidates)}")

    evaluation_matrix = Matrix(ZZ, [signature(e) for e in candidates]).transpose()
    augmented = evaluation_matrix.augment(Matrix(ZZ, 8, 1, outputs))
    determinants = [
        abs(augmented.matrix_from_rows(rows).det())
        for rows in Subsets(range(8), 6)
    ]
    modulus = gcd(value for value in determinants if value)
    for small_prime in (2, 3):
        while modulus % small_prime == 0 and modulus // small_prime > max(outputs):
            modulus //= small_prime
    if modulus <= max(outputs) or modulus > 2**256 or not modulus.is_prime():
        raise ValueError(f"invalid recovered modulus ({modulus.nbits()} bits)")

    field = GF(modulus)
    coefficients = Matrix(field, evaluation_matrix).solve_right(vector(field, outputs))
    lifted = vector(ZZ, map(ZZ, coefficients))
    if any((evaluation_matrix * lifted - output_vector)[i] % modulus for i in range(8)):
        raise ValueError("recovered coefficients do not reproduce the oracle outputs")

    ring = PolynomialRing(Zmod(modulus), 10, "x")
    variables = ring.gens()
    polynomial = ring.zero()
    for coefficient, exponents in zip(coefficients, candidates):
        monomial = prod(x**e for x, e in zip(variables, exponents))
        polynomial += coefficient * monomial

    return {
        "modulus": str(modulus),
        "polynomial": str(polynomial),
        "exponents": [list(map(int, e)) for e in candidates],
    }


HOST = "103.160.213.168"
PORT = 33285
io = remote(HOST, PORT)

# Kalau local process, ganti dengan:
# io = process(["sage", "chall.sage"])

outputs = []

for i, probe in enumerate(PROBES):
    payload = ",".join(map(str, probe))

    io.sendlineafter(b"> ", payload.encode())

    result = io.recvline().strip()
    value = int(result)

    outputs.append(value)

    print(f"Probe {i}: {payload}")
    print(f"Result  : {value}")


try:
    recovered = recover(outputs)

    print("\n[+] Recovered modulus:")
    print(recovered["modulus"])

    print()
    print("[+] Recovered exponents:")
    print(json.dumps(recovered["exponents"]))

    print()
    print("[+] Recovered polynomial:")
    print(recovered["polynomial"])

    recovered_f = recovered["polynomial"]
    recovered_p = recovered["modulus"]

    io.sendlineafter(b"> ", recovered_p.encode())

    flag1 = io.recvline().strip()
    print(f"\n[+] Flag1: {flag1.decode()}\n")

    io.sendlineafter(b"> ", recovered_f.encode())

    flag2 = io.recvline().strip()
    print(f"\n[+] Flag2: {flag2.decode()}\n")
    io.close()

except Exception as error:
    print(f"RECOVERY_ERROR={type(error).__name__}: {error}", file=sys.stderr)
    io.close()
    raise
