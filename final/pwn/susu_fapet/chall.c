#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#define MESSAGE_TIMEOUT_MS 250
#define MESSAGE_POLL_US 5000

char *flag;

static void wait_for_renderer(pid_t child) {
    int status;
    int attempts = (MESSAGE_TIMEOUT_MS * 1000) / MESSAGE_POLL_US;

    for (int i = 0; i < attempts; i++) {
        pid_t result = waitpid(child, &status, WNOHANG);

        if (result == child) {
            if (WIFSIGNALED(status)) {
                puts("\nPesan dibatalkan.");
            }
            return;
        }

        if (result == -1 && errno != EINTR) {
            puts("\nGagal memproses pesan.");
            return;
        }

        usleep(MESSAGE_POLL_US);
    }

    kill(child, SIGKILL);

    while (waitpid(child, &status, 0) == -1 && errno == EINTR) {
    }

    puts("\nPesan dibatalkan.");
}

void menu(void) {
    int junk_size = 4 + (rand() % 20);
    volatile int junk[junk_size];
    char buf[128];
    int *punya_kunci;
    int pilihan;

    for (int i = 0; i < junk_size; i++) {
        junk[i] = 0;
    }

    punya_kunci = mmap(
        NULL,
        sizeof(*punya_kunci),
        PROT_READ | PROT_WRITE,
        MAP_SHARED | MAP_ANONYMOUS,
        -1,
        0
    );

    if (punya_kunci == MAP_FAILED) {
        puts("Gagal alokasi memori!");
        exit(1);
    }

    *punya_kunci = 0;

    while (1) {
        puts("\n>///< Sistem Antrian Susu Fapet IPB >///<");
        puts("1. Ingfo susu hari ini");
        puts("2. Titip pesan buat penjual");
        puts("3. Cek status kulkas");
        puts("4. Ambil susu");
        puts("5. Keluar");
        printf("Pilihan: ");

        if (scanf("%d", &pilihan) != 1) {
            int ch;

            while ((ch = getchar()) != '\n' && ch != EOF) {
            }

            if (ch == EOF) {
                munmap(punya_kunci, sizeof(*punya_kunci));
                return;
            }

            puts("Input tidak valid!");
            continue;
        }

        getchar();

        switch (pilihan) {
            case 1:
                puts("\nSusu segar dari peternakan Fapet IPB");
                puts("Stok hari ini: Susu Sapi Murni 1L");
                puts("Harga: Rp 15.000 / botol");
                puts("Jam buka antrian: 07.00 WIB");
                break;

            case 2: {
                pid_t child;

                printf("Tulis pesanmu: ");

                if (!fgets(buf, sizeof(buf), stdin)) {
                    munmap(punya_kunci, sizeof(*punya_kunci));
                    return;
                }

                buf[strcspn(buf, "\n")] = '\0';
                printf("Pesan kamu: ");

                child = fork();

                if (child < 0) {
                    puts("\nGagal memproses pesan.");
                    break;
                }

                if (child == 0) {
                    /*
                     * VLA dan stack menu tetap diwariskan oleh child.
                     * Offset format string tetap berubah setiap koneksi.
                     */
                    printf(buf);
                    printf("\n");
                    fflush(stdout);
                    _exit(0);
                }

                wait_for_renderer(child);
                break;
            }

            case 3:
                if (*punya_kunci != 0) {
                    puts("\nKamu punya kunci! kulkas dibuka!");
                } else {
                    puts("\nKulkas terkunci!");
                }
                break;

            case 4:
                if (*punya_kunci != 0) {
                    printf("\nFlag: %s\n", flag);
                } else {
                    puts("\nKulkas terkunci!");
                }
                break;

            case 5:
                puts("Dadah~ sampai ketemu nanti!");
                munmap(punya_kunci, sizeof(*punya_kunci));
                return;

            default:
                puts("Pilihan tidak tersedia!");
                break;
        }
    }
}

int main(void) {
    char *env;

    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);

    flag = malloc(128);
    if (!flag) {
        puts("Gagal alokasi memori!");
        exit(1);
    }

    env = getenv("GZCTF_FLAG");

    if (env) {
        strncpy(flag, env, 127);
        flag[127] = '\0';
    } else {
        strcpy(flag, "HackToday26{cucu_mpet}");
    }

    srand(time(NULL) ^ getpid());

    puts("      ^__^");
    puts("      (o.o)\\_______");
    puts("      (___)        )\\/");
    puts("        (          )");
    puts("         \\________/");
    puts("          ||    ||");
    puts("");
    puts("  ==================================");
    puts("   Selamat Datang!");
    puts("   Ppstt, Bantu Sumideng curi start!");
    puts("  ==================================");

    menu();

    free(flag);
    return 0;
}