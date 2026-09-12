# help center

## Author

maccalen

## Categories

Binary Exploitation

## Description

duhhh KRS-ku dan teman-temanku bermasalah, bisa bantu daftarin ga???

## Hint

- rame bgt jadi gamuat nih hm
- speedometer mungkin??? jam juga bisa
- traveling tapi pake tiket kadaluarsa 

## Flag

```HackToday26{4ntri4n_p4nj4n9_Sum1d3n9_pun_t4k_pu14n9_[TEAM_HASH]}```

## Solution

This challenge has two exploitation stages: an integer overflow to pass the gate, followed by a UAF/tcache poisoning primitive to redirect the maintenance handler.

1. Stage 1 - Integer Overflow to Heap Overflow:

- The program asks for `jumlah_anggota`, then computes the allocation size into a `short`.
- Choosing `683` makes `683 * sizeof(pelapor_t) = 65568`, which truncates to `32`.
- The program still loops over all 683 members, so the first member's fields can overflow past the tiny `rombongan` allocation.
- Preserve the next chunk header, then overwrite `petugas->kode_akses` with a known value such as `LETMEIN`.
- Enter the staff panel using the overwritten code.

2. Stage 2 - UAF to Tcache Poisoning:

- `hapus_tiket()` frees a ticket but does not clear `slot_tiket[idx]`.
- The freed ticket can still be viewed and edited, giving a UAF read/write.
- Leak the safe-linking key from a freed tcache chunk.
- Poison the tcache `fd` so a later allocation returns a fake chunk near `maintenance_mode` in `.data`.
- Overwrite `maintenance_mode` with `aktifkan_maintenance_mode`.
- Trigger menu option 5 to execute the maintenance function and print the flag.

## Deployment

Distribute to players:

- `chall`

Keep private:

- Everything else


