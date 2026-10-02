from pwn import *

io = remote("103.160.213.168", 33565)

io.sendlineafter(b"> ", b"1")
io.sendlineafter(b"name: ", b"ardian")
io.recvuntil(b"token: ")
tok = bytearray(bytes.fromhex(io.recvline().strip().decode()))

off = 32 + 1
delta = bytes(a ^ b for a, b in zip(b"guest", b"admin"))
for i in range(5):
    tok[off + i] ^= delta[i]

io.sendlineafter(b"> ", b"2")
io.sendlineafter(b"token: ", tok.hex().encode())
print(io.recvline())
io.close()