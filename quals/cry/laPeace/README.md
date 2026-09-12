# La Peace

## Challenge Info
* **Author:** juliussy
* **Flag:** `HackToday26{d14m0nd_d14m0nd_d14m0nd_d14m0nd_th4t5_l4_p34c3_wh4t_15_50m3_gr33k_5h1t_wh4t_th3_f_15_l4_p34c3_th4t5_l4_p34c3_th4t5_l4_p34c3}`

---

## Description
> La peace what is la peace

---

## Hint
1. Relasi linear antar-state yang bocor masih nyimpen *bounds* yang ketat.
2. Coba cari teknik reduksi buat nemuin vektor pendek.
3. Udah dapet `leaks[0]`? Eits, belum selesai. LCG modulo prima itu bisa jalan dua arah.

---

## Solution
This challenge is a classic **Truncated LCG** (Hidden Number Problem). Out of 384 bits, only the top 144 bits are leaked, leaving the lower 240 bits missing.

1. **State Recovery via Lattice Reduction (LLL):**
   * Express the states as $s_i = (L_i \cdot 2^{240}) + e_i$.
   * Using the linear relation $e_i \equiv a^i \cdot e_0 + Y_i \pmod m$, construct a lattice matrix in SageMath to recover the unknown 240-bit vector $e_0$ via LLL.
2. **Backtracking:**
   * Calculate $a^{-1} \pmod m$ to reverse the LCG state back to the exact point before flag encryption took place.
3. **Decryption:**
   * Advance the LCG forward, compute `sha256(str(state))`, and XOR with the ciphertext to recover the flag.

---

## Deployment Notes
Distribute to players:
* `player/laPeace.py`
* `player/output.txt`

Keep private:
* `private/solve.sage`
* `private/generate.py`
