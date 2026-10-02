#!/bin/bash

# Define the source and output binary names
SOURCE="tamagotchi.cpp"
OUTPUT="tamagotchi"

echo "[*] Compiling ${SOURCE} into ${OUTPUT} with Full RELRO & CET disabled..."

# Compile with:
# -no-pie: Disables Position Independent Executable (forces static addresses)
# -fno-stack-protector: Disables stack canaries
# -mno-shstk: Disables Shadow Stack (shstk) protections
# -fcf-protection=none: Disables Control Flow Protection completely (including IBT)
# -Wl,-z,relro,-z,now: Forces Full RELRO (marks entire GOT as read-only at startup)
g++ -std=c++11 \
	-O0 \
    -fno-devirtualize \
    -no-pie \
    -mno-shstk \
    -fcf-protection=none \
    -Wl,-z,relro,-z,now \
    "${SOURCE}" -o "${OUTPUT}"

# Check if the compilation succeeded
if [ $? -eq 0 ]; then
    echo "[+] Compilation successful! Generated executable: ./${OUTPUT}"
    # Make sure the binary itself is executable
    chmod +x "${OUTPUT}"
else
    echo "[-] Error: Compilation failed."
    exit 1
fi

