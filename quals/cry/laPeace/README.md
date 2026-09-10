# La Peace

## Challenge Info
* **Author:** juliussy
* **Flag:** `HackToday26{d14m0nd_d14m0nd_d14m0nd_d14m0nd_th4t5_l4_p34c3_wh4t_15_50m3_gr33k_5h1t_wh4t_th3_f_15_l4_p34c3_th4t5_l4_p34c3_th4t5_l4_p34c3}`

---

## Description
> Ga ngerti crypto, tapi bikin soal crypto

---

## Hint
1. Missing 240 bits is way too large for brute force ($2^{240}$), but remember: linear relations between truncated states preserve hidden bounds.
2. Finding small unknown vectors satisfying modular linear relations is a classic Hidden Number Problem (HNP). Is there a reduction technique built for finding short vectors?
3. Reaching `leaks[0]` isn't the finish line. LCGs over prime moduli run both ways—don't forget to rewind time before decrypting.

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