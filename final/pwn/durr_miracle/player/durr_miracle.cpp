#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

using namespace std;

struct Item {
    char name[32];
    int price;
    int quantity;
    void (*on_use)();
};

struct EquipmentRelic {
    char name[32];
    int price;
    int quantity;
    void (*on_use)();
};

vector<Item> inventory;
vector<EquipmentRelic> equipment_slot;

Item *pending = nullptr;
bool awaiting_trigger = false;
int omen_delay = 0;

EquipmentRelic prepared_equipment {};
bool prepared_equipment_ready = false;
int prepared_echo_index = 0;

int hp = 77;
int max_hp = 100;
int gold = 200;
int turn_count = 0;
int explore_count = 0;

void forbidden_rite();
void minor_elixir();
void miracle_whisper();
void rusted_blade();
Item make_item(const string &name, int price, int quantity, void (*on_use)());
EquipmentRelic make_equipment(const string &name, int price, int quantity, void (*on_use)());
void explore_ruins();
void visit_shrine();
void bulk_offering();
void equipment_menu();
void satchel_menu();
void status();
void main_menu();
int main(int argc, char **argv);

void materialize_prepared_equipment() {
    if (!prepared_equipment_ready) return;
    if (!equipment_slot.empty()) return;
    equipment_slot.push_back(prepared_equipment);
}

void resolve_omens() {
    if (!awaiting_trigger) return;
    if (omen_delay > 0) { --omen_delay; return; }
    void (*rite)() = pending ? pending->on_use : nullptr;
    awaiting_trigger = false;
    pending = nullptr;
    if (rite) rite();
}

void use_item(size_t idx) {
    Item &it = inventory[idx];
    if (strncmp(it.name, "Durrr's Miracle", 31) == 0) {
        pending = &it;
        awaiting_trigger = true;
        omen_delay = 1;
        return;
    }
    if (it.on_use) it.on_use();
}

void sell_item(size_t idx) {
    int value = inventory[idx].price / 2;
    gold += value;
    inventory.erase(inventory.begin() + static_cast<ptrdiff_t>(idx));
}