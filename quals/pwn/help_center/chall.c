#define _DEFAULT_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#define NAMA_LEN   32
#define NIM_LEN    16
#define EMAIL_LEN  48
#define MAX_TIKET  8

typedef struct {
    char nama[NAMA_LEN];
    char nim[NIM_LEN];
    char email[EMAIL_LEN];
} pelapor_t;

// Urutan field sengaja: nama -> kode_akses -> panjang_nama -> nomor_induk.
// Overflow dari rombongan (heap, alamat lebih rendah) menulis MAJU ke
// alamat lebih tinggi, jadi urutan field ini yang bakal "diterjang"
// duluan oleh overflow, dari nama dulu baru ke kode_akses lalu panjang_nama.
// panjang_nama diletakkan SETELAH kode_akses supaya overwrite ke field ini
// tetap bisa terjadi walau overflow-nya harus "melewati" kode_akses dulu.
typedef struct {
    char nama[8];
    int  panjang_nama;
    char kode_akses[16];
    char nomor_induk[10];
} petugas_t;

typedef struct {
    char isi[32];
} tiket_t;

petugas_t  *petugas = NULL;
pelapor_t  *rombongan = NULL;
tiket_t    *slot_tiket[MAX_TIKET];
int         jumlah_tiket = 0;

// ------- fungsi target akhir (win condition stage 2) -------
void akses_ditolak() {
    printf("Akses ditolak.\n");
}

void aktifkan_maintenance_mode() {
    printf("Maintenance mode diaktifkan...\n");
    fflush(stdout);
    execl("/bin/sh", "sh", (char *)NULL);
}

// Function pointer ini yang jadi TARGET overwrite lewat UAF/tcache poisoning.
void (*maintenance_mode)(void) = akses_ditolak;

// ------- stage 1: integer overflow -> heap overflow -------
void setup_petugas() {
    // Sekarang dipanggil dari DALAM buat_rombongan(), setelah rombongan
    // dialokasikan, supaya chunk petugas ini landing di alamat heap yang
    // LEBIH TINGGI dari rombongan -- searah dengan overflow yang menulis maju.
    petugas = malloc(sizeof(petugas_t));
    strcpy(petugas->nama, "Sumideng");
    const char *kode = getenv("KODE_AKSES");
    if (kode == NULL) kode = "MAMAYO_ADUHHH"; // fallback buat testing lokal tanpa Docker
    strncpy(petugas->kode_akses, kode, sizeof(petugas->kode_akses) - 1);
    petugas->kode_akses[sizeof(petugas->kode_akses) - 1] = '\0';
    petugas->panjang_nama = 8;
    strcpy(petugas->nomor_induk, "199001012");
}

void buat_rombongan() {
    int jumlah_anggota;

    printf("Ada berapa orang dalam rombongan kamu? ");
    fflush(stdout);
    if (scanf("%d", &jumlah_anggota) != 1) {
        printf("Input tidak valid.\n");
        while (getchar() != '\n');
        return;
    }
    while (getchar() != '\n');

    short ukuran = jumlah_anggota * (int)sizeof(pelapor_t);

    if (ukuran <= 0) {
        printf("Ukuran rombongan tidak valid.\n");
        return;
    }

    rombongan = malloc(ukuran);
    if (!rombongan) {
        printf("Alokasi gagal.\n");
        return;
    }

    // Petugas baru di-assign SETELAH rombongan berhasil dialokasikan --
    // otomatis dapet alamat heap lebih tinggi, searah overflow di bawah.
    setup_petugas();

    for (int i = 0; i < jumlah_anggota; i++) {
        printf("-- Data anggota ke-%d --\n", i + 1);

        printf("Nama : ");
        fflush(stdout);
        fgets(rombongan[i].nama, NAMA_LEN, stdin);
        rombongan[i].nama[strcspn(rombongan[i].nama, "\n")] = 0;

        printf("NIM  : ");
        fflush(stdout);
        fgets(rombongan[i].nim, NIM_LEN, stdin);
        rombongan[i].nim[strcspn(rombongan[i].nim, "\n")] = 0;

        printf("Email: ");
        fflush(stdout);
        fgets(rombongan[i].email, EMAIL_LEN, stdin);
        rombongan[i].email[strcspn(rombongan[i].email, "\n")] = 0;
    }

    printf("Rombongan berhasil didaftarkan untuk urusan KRS.\n");
}

void lihat_info_petugas() {
    printf("Nama petugas jaga: %.*s\n", petugas->panjang_nama, petugas->nama);
}

// ------- stage 2: panel loket (gated by kode_akses) -> UAF -------
void buat_tiket() {
    if (jumlah_tiket >= MAX_TIKET) {
        printf("Slot tiket penuh.\n");
        return;
    }
    tiket_t *t = malloc(sizeof(tiket_t));
    if (!t) {
        printf("Alokasi gagal.\n");
        return;
    }
    printf("Isi tiket: ");
    fflush(stdout);
    fgets(t->isi, sizeof(t->isi), stdin);
    t->isi[strcspn(t->isi, "\n")] = 0;

    slot_tiket[jumlah_tiket] = t;
    printf("Tiket dibuat di slot %d.\n", jumlah_tiket);
    jumlah_tiket++;
}

int baca_index(const char *prompt) {
    int idx;
    printf("%s", prompt);
    fflush(stdout);
    if (scanf("%d", &idx) != 1) {
        while (getchar() != '\n');
        return -1;
    }
    while (getchar() != '\n');
    return idx;
}

void hapus_tiket() {
    int idx = baca_index("Slot ke berapa yang mau dihapus? ");
    if (idx < 0 || idx >= jumlah_tiket || !slot_tiket[idx]) {
        printf("Slot tidak valid.\n");
        return;
    }
    free(slot_tiket[idx]);
    // BUG: pointer di slot_tiket[idx] TIDAK di-NULL-kan setelah free().
    printf("Tiket di slot %d dihapus.\n", idx);
}

void edit_tiket() {
    int idx = baca_index("Slot ke berapa yang mau diedit? ");
    if (idx < 0 || idx >= jumlah_tiket || !slot_tiket[idx]) {
        printf("Slot tidak valid.\n");
        return;
    }
    printf("Isi baru: ");
    fflush(stdout);
    fgets(slot_tiket[idx]->isi, sizeof(tiket_t), stdin);
    slot_tiket[idx]->isi[strcspn(slot_tiket[idx]->isi, "\n")] = 0;
    printf("Tiket di slot %d diperbarui.\n", idx);
}

void lihat_tiket() {
    int idx = baca_index("Slot ke berapa yang mau dilihat? ");
    if (idx < 0 || idx >= jumlah_tiket || !slot_tiket[idx]) {
        printf("Slot tidak valid.\n");
        return;
    }
    printf("Isi tiket slot %d: %s\n", idx, slot_tiket[idx]->isi);
}

void panggil_maintenance_mode() {
    maintenance_mode();
}

void mode_petugas() {
    char input_kode[64];
    printf("Masukkan kode verifikasi loket: ");
    fflush(stdout);
    fgets(input_kode, sizeof(input_kode), stdin);
    input_kode[strcspn(input_kode, "\n")] = 0;

    if (strcmp(input_kode, petugas->kode_akses) != 0) {
        printf("Kode verifikasi salah.\n");
        return;
    }

    printf("Kode diterima. Selamat datang di panel loket.\n");

    while (1) {
        printf("\n-- Panel Loket: Kelola Tiket Rombongan --\n");
        printf("1. Buat tiket\n");
        printf("2. Hapus tiket\n");
        printf("3. Edit tiket\n");
        printf("4. Lihat tiket\n");
        printf("5. Aktifkan maintenance mode\n");
        printf("6. Kembali ke menu utama\n");
        printf("Pilihan: ");
        fflush(stdout);

        int pilihan;
        if (scanf("%d", &pilihan) != 1) {
            while (getchar() != '\n');
            continue;
        }
        while (getchar() != '\n');

        if (pilihan == 1) buat_tiket();
        else if (pilihan == 2) hapus_tiket();
        else if (pilihan == 3) edit_tiket();
        else if (pilihan == 4) lihat_tiket();
        else if (pilihan == 5) panggil_maintenance_mode();
        else if (pilihan == 6) return;
        else printf("Pilihan tidak dikenal.\n");
    }
}

void tampilkan_menu() {
    printf("\n=== Sistem Antrian Help Center IPB ===\n");
    printf("1. Daftar rombongan (urusan KRS)\n");
    if (petugas != NULL) {
        printf("2. Lihat info petugas yang menangani rombongan kamu\n");
        printf("3. Panel loket (butuh kode verifikasi)\n");
        printf("4. Keluar\n");
    } else {
        printf("2. Keluar\n");
    }
    printf("Pilihan: ");
    fflush(stdout);
}

int main() {
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);

    printf("Selamat datang di sistem antrian Help Center IPB.\n");
    printf("Antrian KRS sedang ramai, silakan gunakan fitur rombongan jika kamu datang berkelompok.\n");

    while (1) {
        tampilkan_menu();

        int pilihan;
        if (scanf("%d", &pilihan) != 1) {
            printf("Input tidak valid.\n");
            while (getchar() != '\n');
            continue;
        }
        while (getchar() != '\n');

        if (pilihan == 1) {
            buat_rombongan();
        } else if (pilihan == 2 && petugas != NULL) {
            lihat_info_petugas();
        } else if (pilihan == 3 && petugas != NULL) {
            mode_petugas();
        } else if ((pilihan == 4 && petugas != NULL) || (pilihan == 2 && petugas == NULL)) {
            printf("Terima kasih, sampai jumpa!\n");
            break;
        } else {
            printf("Pilihan tidak dikenal.\n");
        }
    }

    return 0;
}