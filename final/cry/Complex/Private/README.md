# Complex Circle — GZCTF Dynamic Flag

Challenge menggunakan environment variable `GZCTF_FLAG`.
`flag.txt` tidak dimasukkan ke Docker image.

## Dynamic flag template

```text
HackToday26{l0ng_l1v3_c0mpl3x_numb3rs_[TEAM_HASH]}
```

Karena leet sudah ditulis manual, tidak perlu `[LEET]`.

## Build

```bash
docker build -t complex-circle:latest .
```

## Local test

```bash
docker run --rm   -e GZCTF_FLAG='HackToday26{l0ng_l1v3_c0mpl3x_numb3rs_TestTeamHash}'   -p 5000:5000   complex-circle:latest
```

Lalu:

```bash
nc 127.0.0.1 5000
```

## GZCTF

- Image: `complex-circle:latest`
- Internal port: `5000`
- Environment variable: `GZCTF_FLAG`
- Dynamic flag template:
  `HackToday26{l0ng_l1v3_c0mpl3x_numb3rs_[TEAM_HASH]}`

Source asli membaca `flag.txt`; versi ini membaca `GZCTF_FLAG`.
Jika env belum diberikan, dummy `TestTeamHash` dipakai untuk testing lokal.
