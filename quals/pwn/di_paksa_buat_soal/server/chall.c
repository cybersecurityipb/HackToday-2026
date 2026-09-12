#define _GNU_SOURCE
#include <fcntl.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <linux/unistd.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/random.h>
#include <unistd.h>

#define MAX_SOAL 7
#define LAMPIRAN_SZ 0x20
#define TARGET_POIN 1000000000UL
#define HANDLER_MASK 0x8b2f0f1d44c0ffeeUL
#define COOKIE_MASK 0x71c3b00b5eedfaceUL
#define HEAP_MASK 0x0d15ea5ed00d1234UL
#define MAX_NASKAH 0x2000

enum {
    OP_SET_SLOT = 0x11,
    OP_SET_DIFF = 0x12,
    OP_SET_META = 0x13,
    OP_SET_NOTE = 0x14,
    OP_SET_TITLE = 0x15,
    OP_SET_CAT = 0x16,
    OP_SET_DESC = 0x17,
    OP_SET_LAMP = 0x18,
    OP_CREATE = 0x31,
    OP_EDIT = 0x32,
    OP_VIEW = 0x33,
    OP_DELETE = 0x34,
    OP_SUBMIT = 0x35,
    OP_CHECK = 0x36,
    OP_EXTRACT = 0x37,
    OP_STAMP = 0x39,
    OP_DROP_LAMP = 0x3a,
    OP_BIG_ALLOC = 0x3b,
    OP_HALT = 0xff,
};

enum {
    SLOT_KOSONG = 0,
    SLOT_HIDUP = 1,
    SLOT_SUDAH_SUBMIT = 2,
    SLOT_DIHAPUS_BIASA = 3,
    SLOT_DIHAPUS_SETELAH_SUBMIT = 4,
};

typedef struct soal {
    /* Dua angka administrasi ini terlihat polos.
       Setelah free, posisinya pas jadi fd/bk chunk besar. Panitia capek, bug senang. */
    uint64_t nomor_revisi;
    uint64_t cap_panitia;
    char memo_panitia[0x10];

    char *lampiran;
    size_t lampiran_size;
    int tingkat_kesulitan;
    int sudah_submit;

    char judul[0x40];
    char kategori[0x20];
    char deskripsi[0x430];
} soal_t;

typedef void (*flag_handler_t)(void);

typedef struct __attribute__((aligned(0x10))) handler_table {
    uintptr_t antrean_panitia;
    uintptr_t tiket_panitia;
    uintptr_t ekstrak_terkunci;
    char pesan[0x68];
} handler_table_t;

typedef struct mesin_panitia {
    uint8_t kunci;
    int slot;
    int diff;
    uint64_t nomor_revisi;
    uint64_t cap_panitia;
    char note[0x10];
    char title[0x40];
    char cat[0x20];
    char desc[0x430];
    unsigned char lamp[LAMPIRAN_SZ];
} mesin_panitia_t;

static soal_t *daftar_soal[MAX_SOAL];
static unsigned int status_slot[MAX_SOAL];
static unsigned long total_poin __attribute__((aligned(0x10)));
static int jumlah_submit;
static uintptr_t handler_cookie;
static uintptr_t heap_seal_key;
static void *memo_terakhir;

static void handler_dummy(void);
void buka_gerbang(void);

handler_table_t meja_handler = {
    .antrean_panitia = 0,
    .tiket_panitia = 0,
    .ekstrak_terkunci = 0,
    .pesan = "Panitia masih melotot. Handler ini belum membuka apa-apa."
};

static void fatal(const char *msg) {
    perror(msg);
    exit(1);
}

static uintptr_t segel_handler(flag_handler_t fn) {
    return ((uintptr_t)fn) ^ handler_cookie;
}

static flag_handler_t buka_segel_handler(uintptr_t nilai) {
    return (flag_handler_t)(nilai ^ handler_cookie);
}

static uintptr_t segel_heap(const void *ptr) {
    return (((uintptr_t)ptr) >> 12) ^ heap_seal_key;
}

static void init_segel(void) {
    if (getrandom(&handler_cookie, sizeof(handler_cookie), 0) != sizeof(handler_cookie))
        fatal("getrandom handler");
    if (getrandom(&heap_seal_key, sizeof(heap_seal_key), 0) != sizeof(heap_seal_key))
        fatal("getrandom heap");

    handler_cookie &= 0x0000ffffffffffffUL;
    handler_cookie |= 0x5555000000000000UL;
    heap_seal_key &= 0x0000000fffffffffUL;
    heap_seal_key |= 0x1357900000000000UL;
}

static void pasang_seccomp(void) {
    struct sock_filter filter[] = {
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, arch)),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, AUDIT_ARCH_X86_64, 0, 5),
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr)),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_execve, 2, 0),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_execveat, 1, 0),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
    };
    struct sock_fprog prog = {
        .len = (unsigned short)(sizeof(filter) / sizeof(filter[0])),
        .filter = filter,
    };

    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) != 0)
        fatal("prctl(NO_NEW_PRIVS)");
    if (prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &prog) != 0)
        fatal("prctl(SECCOMP)");
}

static void baca_garis(const char *prompt, char *buf, size_t size) {
    printf("%s", prompt);
    fflush(stdout);
    if (!fgets(buf, size, stdin))
        exit(0);
    buf[strcspn(buf, "\n")] = 0;
}

static unsigned long baca_ulong(const char *prompt) {
    char buf[0x40];
    baca_garis(prompt, buf, sizeof(buf));
    return strtoul(buf, NULL, 0);
}

static int baca_penuh(void *buf, size_t len) {
    unsigned char *p = buf;
    size_t off = 0;
    while (off < len) {
        ssize_t n = read(STDIN_FILENO, p + off, len - off);
        if (n <= 0)
            return -1;
        off += (size_t)n;
    }
    return 0;
}

static uint8_t ambil_byte(const unsigned char *code, size_t len, size_t *ip) {
    if (*ip >= len)
        exit(0);
    return code[(*ip)++];
}

static uint16_t ambil_u16(const unsigned char *code, size_t len, size_t *ip) {
    uint16_t v = 0;
    for (int i = 0; i < 2; i++)
        v |= (uint16_t)ambil_byte(code, len, ip) << (8 * i);
    return v;
}

static uint32_t ambil_u32(const unsigned char *code, size_t len, size_t *ip) {
    uint32_t v = 0;
    for (int i = 0; i < 4; i++)
        v |= (uint32_t)ambil_byte(code, len, ip) << (8 * i);
    return v;
}

static uint64_t ambil_u64(const unsigned char *code, size_t len, size_t *ip) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++)
        v |= (uint64_t)ambil_byte(code, len, ip) << (8 * i);
    return v;
}

static uint8_t ambil_instruksi(mesin_panitia_t *m, const unsigned char *code, size_t len, size_t *ip) {
    uint8_t raw = ambil_byte(code, len, ip);
    uint8_t op = raw ^ m->kunci;
    m->kunci = (uint8_t)(m->kunci * 0x5d + 0x17);
    return op;
}

static void set_teks(char *dst, size_t dstsz, const unsigned char *code, size_t len, size_t *ip) {
    uint16_t n = ambil_u16(code, len, ip);
    if (n >= dstsz || *ip + n > len) {
        puts("Naskah ditolak editor.");
        exit(0);
    }
    memset(dst, 0, dstsz);
    memcpy(dst, code + *ip, n);
    *ip += n;
}

static void mesin_init(mesin_panitia_t *m) {
    memset(m, 0, sizeof(*m));
    m->slot = 0;
    m->diff = 1;
    strcpy(m->title, "T");
    strcpy(m->cat, "pwn");
    strcpy(m->desc, "D");
    strcpy(m->note, "A");
    memset(m->lamp, 'L', sizeof(m->lamp));
}

static int cek_slot(mesin_panitia_t *m) {
    if (m->slot < 0 || m->slot >= MAX_SOAL) {
        puts("Slot naskah tidak disetujui.");
        return -1;
    }
    return m->slot;
}

static void salin_teks(char *dst, size_t dstsz, const char *src) {
    size_t n = strnlen(src, dstsz - 1);
    memcpy(dst, src, n);
    dst[n] = 0;
}

static void aksi_create(mesin_panitia_t *m) {
    int idx = cek_slot(m);
    if (idx < 0)
        return;
    if (daftar_soal[idx]) {
        puts("Slot itu masih dihantui deadline lama.");
        return;
    }

    char *lampiran = malloc(LAMPIRAN_SZ);
    if (!lampiran)
        fatal("malloc lampiran");
    memset(lampiran, 0, LAMPIRAN_SZ);

    soal_t *s = malloc(sizeof(soal_t));
    if (!s)
        fatal("malloc soal");
    memset(s, 0, sizeof(*s));

    s->lampiran = lampiran;
    s->lampiran_size = LAMPIRAN_SZ;
    daftar_soal[idx] = s;
    status_slot[idx] = SLOT_HIDUP;

    salin_teks(s->judul, sizeof(s->judul), m->title);
    salin_teks(s->kategori, sizeof(s->kategori), m->cat);
    salin_teks(s->deskripsi, sizeof(s->deskripsi), m->desc);
    s->tingkat_kesulitan = m->diff;
    memcpy(s->lampiran, m->lamp, LAMPIRAN_SZ);
    puts("Draft soal dicetak.");
}

static void aksi_edit(mesin_panitia_t *m) {
    int idx = cek_slot(m);
    if (idx < 0)
        return;
    soal_t *s = daftar_soal[idx];
    if (!s) {
        puts("Slot kosong.");
        return;
    }

    s->nomor_revisi = m->nomor_revisi;
    s->cap_panitia = m->cap_panitia;
    salin_teks(s->memo_panitia, sizeof(s->memo_panitia), m->note);
    salin_teks(s->judul, sizeof(s->judul), m->title);
    salin_teks(s->kategori, sizeof(s->kategori), m->cat);
    salin_teks(s->deskripsi, sizeof(s->deskripsi), m->desc);
    s->tingkat_kesulitan = m->diff;
    memcpy(s->lampiran, m->lamp, s->lampiran_size);
    puts("Revisi dipaksa masuk.");
}

static void aksi_view(mesin_panitia_t *m) {
    int idx = cek_slot(m);
    if (idx < 0)
        return;
    soal_t *s = daftar_soal[idx];
    if (!s) {
        puts("Slot kosong.");
        return;
    }

    puts("===== BERKAS PANITIA =====");
    printf("nomor revisi    : 0x%016lx\n", s->nomor_revisi);
    printf("cap panitia     : 0x%016lx\n", s->cap_panitia);
    printf("judul           : %s\n", s->judul);
    printf("kategori        : %s\n", s->kategori);
    printf("kesulitan       : %d\n", s->tingkat_kesulitan);
    printf("deskripsi       : %s\n", s->deskripsi);
    printf("kode lampiran   : 0x%016lx\n", segel_heap(s->lampiran));
    printf("inti lampiran   : 0x%016lx\n", *(unsigned long *)s->lampiran);
    /* Rahasia tidak boleh bergantung pada field soal_t.
       Field soal_t bisa diisi attacker lewat edit legal.
       Status ini side-table global: cuma berubah lewat alur submit/delete,
       lalu bocor hanya karena view masih menerima pointer yang sudah di-free. */
    if (status_slot[idx] == SLOT_DIHAPUS_SETELAH_SUBMIT) {
        printf("tiket panitia   : 0x%016lx\n", meja_handler.ekstrak_terkunci ^ HANDLER_MASK);
        printf("kupon lembur    : 0x%016lx\n", handler_cookie ^ COOKIE_MASK);
        printf("stempel arsip   : 0x%016lx\n", heap_seal_key ^ HEAP_MASK);
    } else {
        puts("berkas rahasia  : masih disegel panitia");
    }
    puts("==========================");
}

static void aksi_delete(mesin_panitia_t *m) {
    int idx = cek_slot(m);
    if (idx < 0)
        return;
    soal_t *s = daftar_soal[idx];
    if (!s) {
        puts("Slot kosong.");
        return;
    }
    if (status_slot[idx] == SLOT_SUDAH_SUBMIT)
        status_slot[idx] = SLOT_DIHAPUS_SETELAH_SUBMIT;
    else
        status_slot[idx] = SLOT_DIHAPUS_BIASA;

    free(s->lampiran);
    free(s);
    puts("Berkas dibuang, indeksnya pura-pura lupa.");
}

static void aksi_drop_lamp(mesin_panitia_t *m) {
    int idx = cek_slot(m);
    if (idx < 0)
        return;
    soal_t *s = daftar_soal[idx];
    if (!s) {
        puts("Slot kosong.");
        return;
    }
    free(s->lampiran);
    puts("Lampiran dibuang, pointer lampiran tetap dipakai.");
}

static void aksi_submit(mesin_panitia_t *m) {
    int idx = cek_slot(m);
    if (idx < 0)
        return;
    soal_t *s = daftar_soal[idx];
    if (!s) {
        puts("Slot kosong.");
        return;
    }
    if (jumlah_submit >= 7) {
        puts("Kuota submit habis.");
        return;
    }
    jumlah_submit++;

    int skor = s->tingkat_kesulitan * 31337;
    if (skor < 0) {
        total_poin = (unsigned long)s - 0x10;
        puts("Skor overflow jadi token lembur.");
        return;
    }

    total_poin += (unsigned int)skor;
    s->sudah_submit = 1;
    if (status_slot[idx] == SLOT_HIDUP)
        status_slot[idx] = SLOT_SUDAH_SUBMIT;
    printf("Skor masuk: %d\n", skor);
}

static void aksi_check(void) {
    printf("Total poin: %lu (0x%lx)\n", total_poin, total_poin);
    puts("Gate terkunci: iya");
}

static void aksi_stamp(mesin_panitia_t *m) {
    char *memo = malloc(LAMPIRAN_SZ);
    if (!memo)
        fatal("malloc memo");
    memo_terakhir = memo;
    volatile unsigned char *p = (volatile unsigned char *)memo;
    for (size_t i = 0; i < LAMPIRAN_SZ; i++)
        p[i] = m->lamp[i];
    puts("Cap rahasia ditempel.");
}

static void aksi_big_alloc(void) {
    void *p = malloc(sizeof(soal_t));
    if (!p)
        fatal("malloc berkas besar");
    puts("Berkas besar diseret ke meja.");
}

static void aksi_extract(void) {
    if (total_poin < TARGET_POIN || (total_poin >> 40) < 0x70) {
        puts("Poin belum cukup.");
        return;
    }
    buka_segel_handler(meja_handler.ekstrak_terkunci)();
}

static void handler_dummy(void) {
    puts("Poin mungkin cukup, tapi handler-nya masih dummy. Panitia tertawa pelan.");
}

void buka_gerbang(void) {
    char buf[0x100];
    int fd = open("flag.txt", O_RDONLY);
    if (fd < 0) {
        puts("flag.txt tidak ketemu.");
        return;
    }
    ssize_t n = read(fd, buf, sizeof(buf) - 1);
    if (n < 0) {
        puts("Gagal baca flag.");
        close(fd);
        return;
    }
    buf[n] = 0;
    puts(buf);
    close(fd);
}

static void jalankan_naskah(unsigned char *code, size_t len) {
    mesin_panitia_t m;
    size_t ip = 0;
    mesin_init(&m);
    m.kunci = ambil_byte(code, len, &ip);

    for (;;) {
        uint8_t op = ambil_instruksi(&m, code, len, &ip);
        switch (op) {
        case OP_SET_SLOT:
            m.slot = (int)(int8_t)ambil_byte(code, len, &ip);
            break;
        case OP_SET_DIFF:
            m.diff = (int)ambil_u32(code, len, &ip);
            break;
        case OP_SET_META:
            m.nomor_revisi = ambil_u64(code, len, &ip);
            m.cap_panitia = ambil_u64(code, len, &ip);
            break;
        case OP_SET_NOTE:
            set_teks(m.note, sizeof(m.note), code, len, &ip);
            break;
        case OP_SET_TITLE:
            set_teks(m.title, sizeof(m.title), code, len, &ip);
            break;
        case OP_SET_CAT:
            set_teks(m.cat, sizeof(m.cat), code, len, &ip);
            break;
        case OP_SET_DESC:
            set_teks(m.desc, sizeof(m.desc), code, len, &ip);
            break;
        case OP_SET_LAMP: {
            uint16_t n = ambil_u16(code, len, &ip);
            if (n > LAMPIRAN_SZ || ip + n > len) {
                puts("Lampiran kebanyakan drama.");
                exit(0);
            }
            memset(m.lamp, 0, sizeof(m.lamp));
            memcpy(m.lamp, code + ip, n);
            ip += n;
            break;
        }
        case OP_CREATE:
            aksi_create(&m);
            break;
        case OP_EDIT:
            aksi_edit(&m);
            break;
        case OP_VIEW:
            aksi_view(&m);
            break;
        case OP_DELETE:
            aksi_delete(&m);
            break;
        case OP_DROP_LAMP:
            aksi_drop_lamp(&m);
            break;
        case OP_BIG_ALLOC:
            aksi_big_alloc();
            break;
        case OP_SUBMIT:
            aksi_submit(&m);
            break;
        case OP_CHECK:
            aksi_check();
            break;
        case OP_EXTRACT:
            aksi_extract();
            break;
        case OP_STAMP:
            aksi_stamp(&m);
            break;
        case OP_HALT:
            puts("Naskah selesai.");
            return;
        default:
            puts("Instruksi panitia tidak dikenal.");
            return;
        }
    }
}

static void unggah_naskah(unsigned char *code, size_t cap, const char *judul) {
    printf("[Naskah/%s] Panitia minta instruksi revisi.\n", judul);
    unsigned long len = baca_ulong("Panjang naskah: ");
    if (len == 0)
        return;
    if (len > cap) {
        puts("Naskah terlalu panjang buat panitia yang kurang tidur.");
        exit(0);
    }
    printf("Isi naskah: ");
    fflush(stdout);
    if (baca_penuh(code, len) != 0)
        exit(0);
    jalankan_naskah(code, len);
}

static void menu(void) {
    puts("");
    puts("=== Dipaksa Buat Soal ===");
    puts("1. Buat Soal");
    puts("2. Edit Soal");
    puts("3. Lihat Soal");
    puts("4. Hapus Soal");
    puts("5. Submit Soal");
    puts("6. Cek Total Poin");
    puts("7. Ekstrak Flag");
    puts("8. Jalankan Naskah Panitia");
    puts("9. Menyerah");
    printf("> ");
    fflush(stdout);
}

int main(void) {
    unsigned char code[MAX_NASKAH];

    setvbuf(stdin, NULL, _IONBF, 0);
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stderr, NULL, _IONBF, 0);
    init_segel();
    meja_handler.antrean_panitia = ((uintptr_t)&meja_handler) >> 12;
    meja_handler.ekstrak_terkunci = segel_handler(handler_dummy);
    pasang_seccomp();

    puts("Panitia: bikin soal sampai 1.000.000.000 poin, baru boleh pulang.");
    puts("Panitia juga minta semua kerja serius ditulis sebagai naskah revisi.");
    for (;;) {
        menu();
        switch ((int)baca_ulong("")) {
        case 1: unggah_naskah(code, sizeof(code), "Buat Soal"); break;
        case 2: unggah_naskah(code, sizeof(code), "Edit Soal"); break;
        case 3: unggah_naskah(code, sizeof(code), "Lihat Soal"); break;
        case 4: unggah_naskah(code, sizeof(code), "Hapus Soal"); break;
        case 5: unggah_naskah(code, sizeof(code), "Submit Soal"); break;
        case 6: aksi_check(); break;
        case 7: aksi_extract(); break;
        case 8: unggah_naskah(code, sizeof(code), "Batch"); break;
        case 9: puts("Panitia: tidak semudah itu, tapi ya sudah."); return 0;
        default: puts("Menu tidak ada, sama seperti belas kasihan panitia.");
        }
    }
}
