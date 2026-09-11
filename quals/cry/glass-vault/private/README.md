# Glass Vault

## Challenge Info

| **Author** | elgory |
| **Flag** | `HackToday26{m4th_15_5c4m_j0rd4n_f0rm_9035_6rrr_40b7d6ec2769932637b56def6890edf8}` |
| **Description** | Every vault has a crack somewhere. Find it! |
| **Files** | `chall.py`, `out` |

---

## Hints

Hint 1

Size isn't security.

Hint 2

Something in here repeats far sooner than 256 bits.

Hint 3

This isn't a new idea. It's been broken in print.

---

## Solution

### 1. Identify the scheme

`chall.py` implements a **semidirect product key exchange** (à la
Habeeb–Kahrobaei–Koupparis–Shpilrain), extended with a **Frobenius-type
endomorphism** (à la Kahrobaei–Lam–Shpilrain), over the platform
`Mat_3(GF(2^127))`.

- `H` (public invertible matrix) and `M` (public matrix) are the base
  elements.
- `ψ(X) = X^4` (component-wise 4th power) is a ring endomorphism of
  `GF(2^127)` — the square of the Frobenius map. Since `[GF(2^127):GF(2)] = 127`
  is prime, `ψ` has **order exactly 127** as a map on the field.
- The combined automorphism is `φ(X) = H⁻¹ · ψ(X) · H`.
- Each party's public key has the closed form:

  ```
  A(m) = [∏_{i=0}^{m-1} ψ^i(H⁻¹)] · [∏_{j=m-1}^{0} ψ^j(HM)]
  ```

- The shared secret is `K = φ^m(B) · A = φ^n(A) · B`.

The **3×3 dimension and 256-bit private keys are a deliberate red
herring** — they make the problem look like it requires solving a
discrete log in a group of order ~2^249. It does not.

### 2. Exploit periodicity of ψ (order 127)

Write `m = 127·q + r` with `0 ≤ r < 127`. Because `ψ^127 = id`, `A(m)`
decomposes as:

```
A(m) = CycleHinv^q · P(r) · Q(r) · CycleHM^q
```

where `CycleHinv = ∏_{i=0}^{126} ψ^i(H⁻¹)`, `CycleHM = ∏_{j=126}^{0} ψ^j(HM)`,
and `P(r), Q(r)` are the analogous partial products up to `r`. **`q` and `r`
are all that matter — the actual size of `m` (64-bit or 256-bit) is
irrelevant to the attack.**

### 3. Recover `r` via determinant

Since `ψ` is a field automorphism, `det` commutes with it:
`det(ψ(X)) = ψ(det(X)) = det(X)^4`. Taking determinants of `A(m)`
collapses the whole matrix equation into a single scalar equation in
`det(M)`. Brute-forcing `r = 0..126` and checking this scalar equation
against the public `det(A)` directly recovers `r` — no matrix operations
needed.

### 4. Recover `q` via Jordan form + discrete log + CRT

With `r` known, `CycleHinv^q` and `CycleHM^q` are the only unknowns left.
Extend the field to `GF(2^127·6)` (large enough to split the degree-3
characteristic polynomials), diagonalize `CycleHinv` and `CycleHM` via
Jordan Normal Form, and the matrix equation splits into **3 independent
scalar discrete-log problems**, one per eigenvalue pair.

Crucially, the relevant multiplicative orders here turn out to be tiny
(single or double digits in our tests) — `q` only needs to be recovered
**modulo these small orders**, then reassembled via CRT. This is why the
huge 256-bit private key never mattered: the attacker never needs to
know `q` itself, only `q mod (small number)`.

### 5. Reconstruct and decrypt

With `r` and `q mod (...)` known, reconstruct an **equivalent** (much
smaller) private key `m_equiv = q·127 + r` that produces the exact same
public key `A`. Compute the shared secret the same way a legitimate
party would:

```
K = φ^(m_equiv)(B) · A
```

Hash it, and decrypt the AES-CBC ciphertext to recover the flag.

### Reference

- Habeeb, Kahrobaei, Koupparis, Shpilrain — *Public key exchange using
  semidirect product of (semi)groups* (ACNS 2013)
- Kahrobaei, Lam, Shpilrain — *Public key exchange using extensions by
  endomorphisms and matrices over a Galois field*
- Ding, Miasnikov, Ushakov — *A Linear Attack on a Key Exchange Protocol
  Using Extensions of Matrix Semigroups* (ePrint 2015/018)

### Solve script

See [`solver.sage`](./solver.sage) for the full working
implementation of the attack described above.
