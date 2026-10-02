#include <iostream>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <unistd.h>
#include <ctime>

class Owner {
public:
    virtual void run(const char *cmd) {
        std::cout << "\nWelcome, owner! I miss you!\n";
        system(cmd);
    }
};

class Pet {
public:
    virtual void play(const char *toy) {
        std::cout << "\n──────────────────────────────────────────────────\n";
        std::cout << "  /ᐠ - ⩊ -マ ₊˚⊹♡ \n";
        std::cout << "  Your pet plays happily with the " << toy << " <3 !\n";
        std::cout << "──────────────────────────────────────────────────\n";
    }
};

void ask_item(Pet *pet_ptr);
void keep_class();

int main() {
    std::setvbuf(stdout, NULL, _IONBF, 0);
    srand(time(NULL));
    keep_class();

    int satiety = 65;   
    int happiness = 40;
    int choice;

    char* buf = new char[64];
    Pet* g = new Pet();

    std::cout << "======================================\n";
    std::cout << "          ♡ MY TAMAGOTCHI ♡     \n";
    std::cout << "======================================\n";

    while (true) {
        std::cout << "\n  /ᐠ - ˕ -マ  \n";
        std::cout << "─── PET STATUS ───────────────────────\n";
        printf("  Satiety Level  : %d%%\n", satiety);
        printf("  Happiness Level: %d%%\n", happiness);
        std::cout << "──────────────────────────────────────\n";

        std::cout << "1. Feed my pet\n";
        std::cout << "2. Play with my pet\n";
        std::cout << "3. Sing my pet to sleep\n";
        std::cout << "4. Exit Game\n";
        std::cout << "> ";
        
        if (!(std::cin >> choice)) break;

        if(choice == 1){
            std::cout << "\n─── FEEDING TIME ─────────────────────\n";
            std::cout << "  ദ്ദി/ᐠ - ⩊ -マ  [+] Nyan, thanks for the snack, hooman!\n\n";
            
            satiety = (satiety < 85) ? satiety + 15 : 100;

            // only drop happiness sometimes
            if (rand() % 2 == 1) {
                std::cout << "  /ᐠ > ˕ <マ ✿  [~] Your pet ate well, but it wants your attention...\n";
                std::cout << "                (-Happiness)*\n";
                happiness = (happiness > 10) ? happiness - 10 : 0;
            } else {
                std::cout << "  /ᐠ o ⩊ o マ 💗  [~] Your pet purrs happily while munching! (+Happiness)\n";
                happiness = (happiness < 95) ? happiness + 5 : 100;
            }
            std::cout << "──────────────────────────────────────\n";
        } 
        else if(choice == 2){
            ask_item(g); 
            happiness = (happiness < 75) ? happiness + 25 : 100;
            satiety = (satiety > 10) ? satiety - 10 : 0; 
        } 
       else if(choice == 3){
            std::cout << "Sing a sweet lullaby to help your pet relax? (y/n): ";
            std::cin.ignore(); 

            gets(buf); 

            if (strcmp(buf, "y") == 0) {
				std::cout << "\n──────────────────────────────────────────────────\n";
                std::cout << "/ᐠ - ˕ -マ 💤 [+] Aww, your pet purrs itself to sleep hearing your voice!\n";
				std::cout << "──────────────────────────────────────────────────\n";
            } else {
                std::cout << "[-] Going back to the lobby...\n";
            }
        }
        else if(choice == 4){
            std::cout << "\n──────────────────────────────────────\n";
            std::cout << "  /ᐠ ╥ ˕ ╥マ  Goodbye! See u next time...\n";
            std::cout << "──────────────────────────────────────\n";
            break;
        } 
        else {
            std::cout << "[-] Sowrry, invalid choice :(\n";
        }
    }

    delete[] buf;
    delete g;
    return 0;
}

void ask_item(Pet *pet_ptr) {
    char name[100];
    std::cout << "> Enter the item name to give to your pet: ";
    std::cin.ignore();
    fgets(name, 100, stdin);
    name[strcspn(name, "\n")] = '\0';
    
    pet_ptr->play(name);
}

void keep_class() {
    Owner e;
}

