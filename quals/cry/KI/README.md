# KI 

## Challenge Info
* **Author:** juliussy
* **Flag:** `HackToday26{aduh_m44f_k4l0_g4mp4ng_4w4k_g4_d4p3t_KI_s3m_1n1}`

---

## Description
> A student decided to try making cryptography challenges, even though they didn't get into the Information Security course this semester.

---

## Hint
1. Coba perhatiin arah shift di fungsi `scramble()`. Bit-bit atas beneran peduli sama bit bawah ga sih?
2. Walaupun cuma sebagian bit teratas yang dibocorin, transformasinya masih bisa dibalikin ga ya?
3. Kalau bit asli dari statenya udah dapet, sisanya tinggal reduksi lattice biasa.

---

## Solution
This challenge combines a **non-algebraic bitwise permutation (XOR-shift)** with a **Truncated LCG (Hidden Number Problem)**.

1. **Unscrambling the Leaks:**
   * Since all bit shifts in `scramble` are right-shifts (`>>`), bit $k$ of the output only depends on bits $\ge k$ of the input.
   * The top 144 bits of the original state can be recovered independently from the leaked 144 bits using bit-parallel XOR-shift inversion:
     $$val \gets val \oplus (val \gg s)$$
     sequentially for shifts $s \in [67, 31, 17]$.

2. **Lattice Reduction (Kannan's Embedding):**
   * With the true truncated values $s_i \gg 240$ recovered, express each state in terms of $s_0$:
     $$s_i \equiv a^i s_0 + K_i \pmod m$$
   * Construct a $31 \times 31$ Kannan embedding lattice to recover the unknown lower 240 bits ($e_0$).
   * Running LLL recovers the vector $(e_1, \dots, e_{n-1}, e_0, 2^{239})$ in under 0.15 seconds.
   * Backtrack the LCG from the recovered state $s_0$ to generate the keystream and decrypt the flag.

---

## Deployment Notes
Distribute to players:
* `player/KI.py`
* `player/output.txt`

Keep private:
* `private/solve.sage`
* `private/generate.py`
