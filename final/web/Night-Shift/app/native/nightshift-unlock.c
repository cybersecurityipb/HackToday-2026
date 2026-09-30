/*
 * nightshift-unlock
 *
 * Privileged helper used by the maintenance subsystem to read
 * facility secrets that are not directly accessible to the
 * application service account. Installed setuid-root so that the
 * (unprivileged) application user can invoke it without holding
 * read access to /app/secrets itself.
 */
#include <stdio.h>
#include <string.h>
#include <unistd.h>

int main(int argc, char **argv) {
    setuid(0);
    setgid(0);

    if (argc < 2) {
        printf("nightshift-unlock: privileged maintenance helper\n");
        printf("usage: nightshift-unlock [--status|--unlock]\n");
        return 0;
    }

    if (strcmp(argv[1], "--status") == 0) {
        printf("MT-99 unlock daemon: idle\n");
        return 0;
    }

    if (strcmp(argv[1], "--unlock") == 0) {
        FILE *f = fopen("/app/secrets/final.key", "r");
        if (!f) {
            printf("nightshift-unlock: secret unavailable\n");
            return 1;
        }
        char buf[512];
        if (fgets(buf, sizeof(buf), f) != NULL) {
            printf("%s\n", buf);
        }
        fclose(f);
        return 0;
    }

    printf("nightshift-unlock: unknown option '%s'\n", argv[1]);
    return 1;
}
