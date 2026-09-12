#!/usr/bin/env python3
import os
import sys

# Ambil flag dinamis dari environment variable GZCTF
DYNAMIC_FLAG = os.getenv("GZCTF_FLAG", "flag{placeholder_flag_not_set}")

# Daftar pertanyaan dan jawaban (case-insensitive)
QUIZ = [
    {
        "q": "1. Situs apa yang jadi sasaran attacker?",
        "hint": "xxxxxxxxx.xxxxx",
        "answer": "wordpress.local"
    },
    {
        "q": "2. Berapa banyak attacker mencoba login?",
        "hint": "xx",
        "answer": "43"
    },
    {
        "q": "3. Apa ip address attacker?",
        "hint": "xxx.xxx.x.x",
        "answer": "192.168.1.3"
    },
    {
        "q": "4. Apa komponen yang di exploitasi?",
        "hint": "Xxxxx",
        "answer": "Avada"
    },
    {
        "q": "5. Apa CVE IDnya?",
        "hint": "XXX-xxxx-xxxxx",
        "answer": "CVE-2026-18431"
    },
    {
        "q": "6. Apa endpoint yang dieksploitasi?",
        "hint": "xxxxx-xxxx.xxx",
        "answer": "admin-ajax.php"
    },
    {
        "q": "7. Apa nama file yang digunakan sebagai backdoor?",
        "hint": "xx-xxxxxxxxxxx-xxxxx.xxx",
        "answer": "wp-performance-cache.php"
    },
    {
        "q": "8. Parameter yang digunakan backdoor?",
        "hint": "xxx_xxxx",
        "answer": "wpc_diag"
    },
    {
        "q": "9. Perintah yang pertama kali dieksekusi?",
        "hint": "xx",
        "answer": "id"
    }
]

def print_banner():
    print("=" * 55)
    print("   CTF FORENSIC: ANALISIS KOMPROMI WORDPRESS")
    print("=" * 55)
    print("Anda diberikan file memory dump (.lime).")
    print("Jawab pertanyaan berikut untuk mendapatkan flag.")

def start_quiz():
    print_banner()

    total = len(QUIZ)

    for idx, item in enumerate(QUIZ, start=1):
        print(f"[Soal {idx}]")
        print(item["q"])
        print(f"Hint: {item['hint']}")

        try:
            user_input = input("> ").strip()
        except EOFError:
            print("\n[!] Koneksi terputus.")
            sys.exit(1)

        # Jika salah → putus koneksi
        if user_input.lower() != item["answer"].lower():
            sys.exit(1)

    # Semua benar → tampilkan flag
    print("=" * 55)
    print(f"Flag Anda: {DYNAMIC_FLAG}")
    print("=" * 55)

if __name__ == "__main__":
    start_quiz()
