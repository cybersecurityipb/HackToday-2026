#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <limits>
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

static_assert(sizeof(Item) == sizeof(EquipmentRelic), "relic vessels must share a shape");
static_assert(offsetof(Item, on_use) == offsetof(EquipmentRelic, on_use), "rite slot must align");

constexpr size_t CALIBRATED_SATCHEL_CAPACITY = 8;
constexpr int STARTING_GOLD = 200;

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
int gold = STARTING_GOLD;
int turn_count = 0;
int explore_count = 0;

void forbidden_rite();
void miracle_whisper();
void minor_elixir();
void rusted_blade();

void copy_name(char dst[32], const string &src) {
    memset(dst, 0, 32);
    strncpy(dst, src.c_str(), 31);
}

Item make_item(const string &name, int price, int quantity, void (*on_use)()) {
    Item item {};
    copy_name(item.name, name);
    item.price = price;
    item.quantity = quantity;
    item.on_use = on_use;
    return item;
}

EquipmentRelic make_equipment(const string &name, int price, int quantity, void (*on_use)()) {
    EquipmentRelic relic {};
    copy_name(relic.name, name);
    relic.price = price;
    relic.quantity = quantity;
    relic.on_use = on_use;
    return relic;
}

int read_int(const string &prompt) {
    cout << prompt;
    int value = 0;
    if (!(cin >> value)) {
        cin.clear();
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        return -1;
    }
    cin.ignore(numeric_limits<streamsize>::max(), '\n');
    return value;
}

string read_line(const string &prompt) {
    cout << prompt;
    string line;
    getline(cin, line);
    return line;
}

void wait_for_enter() {
    cout << "\nPress Enter to follow the next omen...";
    string line;
    getline(cin, line);
}

void show_banner() {
    cout
        << "============================================================\n"
        << "              DURRR'S MIRACLE: RUINS OF DUSK\n"
        << "============================================================\n"
        << "The moon hangs like a cracked coin above the black ziggurat.\n"
        << "Your satchel smells of incense, iron, and old decisions.\n\n";
}

void forbidden_rite() {
    cout
        << "\n*** Durrr's Miracle resonates with a power beyond mortal reach... ***\n"
        << "The air folds inward. A forbidden syllable opens the sealed reliquary.\n";

    ifstream flag("flag.txt");
    if (!flag) {
        cout << "The reliquary is empty. The shrine expected flag.txt beside the rite.\n";
        return;
    }

    string line;
    while (getline(flag, line)) {
        cout << line << '\n';
    }
}

void miracle_whisper() {
    cout
        << "\nDurrr's Miracle exhales violet smoke and grants nothing you can name.\n"
        << "A softer power may have answered, somewhere behind the veil.\n";
}

void minor_elixir() {
    hp += 25;
    if (hp > max_hp) {
        hp = max_hp;
    }
    cout << "\nYou drink the Minor Elixir. Warmth crawls through your bones. HP is now " << hp << ".\n";
}

void rusted_blade() {
    cout
        << "\nYou raise the Rusted Blade. Its edge remembers a war that history forgot.\n"
        << "The weapon approves of your patience, but changes nothing today.\n";
}

void add_item(const Item &item) {
    inventory.push_back(item);
}

void print_item_line(size_t i, const Item &item) {
    cout << setw(2) << i << ". "
              << left << setw(31) << item.name << right
              << " price " << setw(3) << item.price
              << " qty " << item.quantity << '\n';
}

void materialize_prepared_equipment() {
    if (!prepared_equipment_ready) {
        return;
    }
    if (!equipment_slot.empty()) {
        cout << "The equipment circle is already occupied; the prepared relic waits in silence.\n";
        return;
    }

    equipment_slot.reserve(CALIBRATED_SATCHEL_CAPACITY);
    for (int i = 0; i < prepared_echo_index; ++i) {
        equipment_slot.push_back(make_equipment("Pale Echo", 0, 1, miracle_whisper));
    }
    equipment_slot.push_back(prepared_equipment);

    cout
        << "The shrine socket drinks the bulk offering and binds your prepared relic into the equipment circle.\n"
        << "A silver thread now runs between satchel and slot.\n";
}

void resolve_omens() {
    if (!awaiting_trigger) {
        return;
    }

    if (omen_delay > 0) {
        --omen_delay;
        return;
    }

    cout << "\nThe deferred omen reaches its appointed breath.\n";
    void (*rite)() = pending ? pending->on_use : nullptr;

    awaiting_trigger = false;
    pending = nullptr;

    if (rite) {
        rite();
    } else {
        cout << "The rite finds no mouth to speak through.\n";
    }
}

void explore_ruins() {
    static const char *monsters[] = {
        "a choir of jawless spirits",
        "the Candle-Wyrm of the lower crypt",
        "a saint-shaped thing wearing too many hands",
        "an obsidian jackal with human eyes"
    };
    static const int wounds[] = {7, 11, 5, 13};
    static const int rewards[] = {18, 23, 16, 29};

    int idx = explore_count % 4;
    ++explore_count;

    cout << "\nYou descend beneath the ruin arch and face " << monsters[idx] << ".\n";
    hp -= wounds[idx];
    if (hp < 1) {
        hp = 1;
        cout << "A death curse grips your throat, but the shrine refuses to let you fall.\n";
    }
    gold += rewards[idx];
    cout << "You survive the omen. Lost HP: " << wounds[idx]
              << ", gained gold: " << rewards[idx] << ".\n";

    if (explore_count % 2 == 0) {
        static const char *relics[] = {
            "Cursed Fingerbone",
            "Moonlit Talisman",
            "Glass Oracle",
            "Ashen Idol"
        };
        const char *name = relics[(explore_count / 2 - 1) % 4];
        add_item(make_item(name, 14, 1, nullptr));
        cout << "Among the dust, you claim a relic: " << name << ".\n";
    } else {
        cout << "Only salt, dust, and a bad prophecy answer your search.\n";
    }
}

void buy_single_item(const Item &item) {
    if (gold < item.price) {
        cout << "The shrine bell gives one dry note. You lack the gold.\n";
        return;
    }
    gold -= item.price;
    add_item(item);
    cout << item.name << " slides into your satchel. Gold left: " << gold << ".\n";
}

void bulk_offering() {
    constexpr int bulk_price = 25;
    if (gold < bulk_price) {
        cout << "The offering bowl remains cold. You need " << bulk_price << " gold.\n";
        return;
    }

    gold -= bulk_price;
    cout << "\nYou pour five coins of intent into the shrine's hungry bowl.\n";
    for (int i = 0; i < 5; ++i) {
        add_item(make_item("Bulk Offering", 5, 1, nullptr));
        cout << "  Offering " << (i + 1) << " vanishes under black wax.\n";
    }
    cout << "The bulk rite settles. Gold left: " << gold << ".\n";

    materialize_prepared_equipment();
}

void visit_shrine() {
    while (true) {
        cout
            << "\n-- Shrine of Crooked Benedictions --\n"
            << "Gold: " << gold << "\n"
            << "1. Minor Elixir        10 gold\n"
            << "2. Rusted Blade        18 gold\n"
            << "3. Durrr's Miracle     41 gold\n"
            << "4. Bulk Offering       25 gold\n"
            << "5. Leave shrine\n";

        int choice = read_int("> ");
        switch (choice) {
            case 1:
                buy_single_item(make_item("Minor Elixir", 10, 1, minor_elixir));
                return;
            case 2:
                buy_single_item(make_item("Rusted Blade", 18, 1, rusted_blade));
                return;
            case 3:
                buy_single_item(make_item("Durrr's Miracle", 41, 1, miracle_whisper));
                return;
            case 4:
                bulk_offering();
                return;
            case 5:
                cout << "The shrine curtains close like tired eyelids.\n";
                return;
            default:
                cout << "The shrine does not recognize that gesture.\n";
                break;
        }
    }
}

void inspect_inventory() {
    if (inventory.empty()) {
        cout << "\nYour satchel is empty except for a cold draft.\n";
        return;
    }

    cout << "\n-- Satchel of Questionable Blessings --\n";
    for (size_t i = 0; i < inventory.size(); ++i) {
        print_item_line(i, inventory[i]);
    }
}

void use_item(size_t idx) {
    if (idx >= inventory.size()) {
        cout << "Your hand closes on a memory instead of an item.\n";
        return;
    }

    Item &it = inventory[idx];
    if (strncmp(it.name, "Durrr's Miracle", 31) == 0) {
        pending = &it;
        awaiting_trigger = true;
        omen_delay = 1;
        cout
            << "\nDurrr's Miracle begins to stir in your grasp...\n"
            << "Its power will manifest shortly, when the next omen completes.\n";
        return;
    }

    if (it.on_use) {
        it.on_use();
    } else {
        cout << "\nYou turn " << it.name << " over in your palm. It has no waking rite.\n";
    }
}

void sell_item(size_t idx) {
    if (idx >= inventory.size()) {
        cout << "No merchant will buy a thing you do not possess.\n";
        return;
    }

    int value = inventory[idx].price / 2;
    cout << "You sell " << inventory[idx].name << " for " << value << " gold.\n";
    gold += value;
    inventory.erase(inventory.begin() + static_cast<ptrdiff_t>(idx));
}

void satchel_menu() {
    inspect_inventory();
    if (inventory.empty()) {
        return;
    }

    cout
        << "\n1. Inspect a relic\n"
        << "2. Use a relic\n"
        << "3. Sell a relic\n"
        << "4. Close satchel\n";
    int choice = read_int("> ");
    if (choice == 4) {
        return;
    }

    int idx = read_int("Relic index: ");
    if (idx < 0 || static_cast<size_t>(idx) >= inventory.size()) {
        cout << "The satchel refuses that numbering.\n";
        return;
    }

    switch (choice) {
        case 1:
            cout << "\n" << inventory[idx].name
                      << " carries a price of " << inventory[idx].price
                      << " and a quantity mark of " << inventory[idx].quantity << ".\n";
            break;
        case 2:
            use_item(static_cast<size_t>(idx));
            break;
        case 3:
            sell_item(static_cast<size_t>(idx));
            break;
        default:
            cout << "The satchel clasp clicks shut.\n";
            break;
    }
}

uintptr_t read_hex_address(const string &prompt) {
    string text = read_line(prompt);
    if (text.rfind("0x", 0) == 0 || text.rfind("0X", 0) == 0) {
        text = text.substr(2);
    }

    uintptr_t value = 0;
    for (char ch : text) {
        value <<= 4;
        if (ch >= '0' && ch <= '9') {
            value += static_cast<unsigned>(ch - '0');
        } else if (ch >= 'a' && ch <= 'f') {
            value += static_cast<unsigned>(ch - 'a' + 10);
        } else if (ch >= 'A' && ch <= 'F') {
            value += static_cast<unsigned>(ch - 'A' + 10);
        } else {
            return 0;
        }
    }
    return value;
}

void equipment_menu() {
    cout
        << "\n-- Equipment Slot: Circle of Bone and Brass --\n"
        << "The circle mirrors a satchel vessel when a bulk offering is bound.\n\n";

    if (equipment_slot.empty()) {
        cout << "No relic is currently equipped.\n";
    } else {
        for (size_t i = 0; i < equipment_slot.size(); ++i) {
            cout << setw(2) << i << ". "
                      << equipment_slot[i].name
                      << " / sigil 0x"
                      << hex << reinterpret_cast<uintptr_t>(equipment_slot[i].on_use)
                      << dec << '\n';
        }
    }

    cout
        << "\n1. Prepare a relic for the next bulk binding\n"
        << "2. Bind prepared relic now\n"
        << "3. Cleanse equipment circle\n"
        << "4. Leave circle\n";

    int choice = read_int("> ");
    switch (choice) {
        case 1: {
            string name = read_line("Relic name to etch: ");
            if (name.empty()) {
                name = "Nameless Hex";
            }
            int echo = read_int("Satchel echo index to mirror (0-7): ");
            if (echo < 0) {
                echo = 0;
            }
            if (echo > 7) {
                echo = 7;
            }
            uintptr_t addr = read_hex_address("Binding sigil as hex address: ");
            void (*binding)() = reinterpret_cast<void (*)()>(addr);
            if (name == "Minor Elixir") {
                binding = minor_elixir;
            }
            prepared_equipment = make_equipment(
                name,
                0,
                1,
                binding
            );
            prepared_equipment_ready = true;
            prepared_echo_index = echo;
            cout << "The circle remembers " << prepared_equipment.name
                      << " at echo " << prepared_echo_index << ".\n";
            break;
        }
        case 2:
            materialize_prepared_equipment();
            break;
        case 3:
            equipment_slot.clear();
            equipment_slot.shrink_to_fit();
            cout << "Saltwater hisses across the brass circle. The slot is clean.\n";
            break;
        case 4:
            cout << "The equipment circle dims.\n";
            break;
        default:
            cout << "The circle ignores that rite.\n";
            break;
    }
}

void rest() {
    hp += 20;
    if (hp > max_hp) {
        hp = max_hp;
    }
    cout << "\nYou sleep beneath a mural of eyeless kings. HP is now " << hp << ".\n";
}

void status() {
    cout
        << "\n-- Adventurer's Omen Ledger --\n"
        << "HP:        " << hp << "/" << max_hp << "\n"
        << "Gold:      " << gold << "\n"
        << "Turn:      " << turn_count << "\n"
        << "Satchel:   size " << inventory.size()
        << ", capacity " << inventory.capacity() << "\n"
        << "Equipment: size " << equipment_slot.size()
        << ", capacity " << equipment_slot.capacity() << "\n";

    if (awaiting_trigger) {
        cout << "Omen:      Durrr's Miracle is still gathering breath.\n";
    } else {
        cout << "Omen:      None breathing loudly enough to hear.\n";
    }
}

void main_menu() {
    while (true) {
        cout
            << "\n================== Main Omen ==================\n"
            << "1. Explore the Ruins\n"
            << "2. Visit the Shrine\n"
            << "3. Satchel\n"
            << "4. Equipment Slot\n"
            << "5. Rest\n"
            << "6. Check Status\n"
            << "7. Quit\n";

        int choice = read_int("> ");
        ++turn_count;

        switch (choice) {
            case 1:
                explore_ruins();
                break;
            case 2:
                visit_shrine();
                break;
            case 3:
                satchel_menu();
                break;
            case 4:
                equipment_menu();
                break;
            case 5:
                rest();
                break;
            case 6:
                status();
                break;
            case 7:
                cout << "You leave the ruins. The ruins do not leave you.\n";
                return;
            default:
                cout << "The stars rearrange themselves into a rude refusal.\n";
                break;
        }

        resolve_omens();
    }
}

void calibration_report() {
    vector<Item> probe;
    probe.reserve(CALIBRATED_SATCHEL_CAPACITY);
    size_t initial = probe.capacity();
    for (size_t i = 0; i < CALIBRATED_SATCHEL_CAPACITY; ++i) {
        probe.push_back(make_item("Probe", 0, 1, nullptr));
    }
    probe.push_back(make_item("Growth Probe", 0, 1, nullptr));
    size_t grown = probe.capacity();

    cout
        << "sizeof(Item)=" << sizeof(Item) << "\n"
        << "sizeof(EquipmentRelic)=" << sizeof(EquipmentRelic) << "\n"
        << "offsetof(Item::on_use)=" << offsetof(Item, on_use) << "\n"
        << "initial_capacity=" << initial << "\n"
        << "grown_capacity=" << grown << "\n"
        << "required_filler_after_miracle=7\n";

    if (sizeof(Item) != 48 || initial != 8 || grown != 16) {
        cerr << "Calibration mismatch for this toolchain.\n";
        exit(1);
    }
}

int main(int argc, char **argv) {
    cout.setf(ios::unitbuf);

    if (argc == 2 && strcmp(argv[1], "--calibrate") == 0) {
        calibration_report();
        return 0;
    }

    inventory.reserve(CALIBRATED_SATCHEL_CAPACITY);
    if (inventory.capacity() != CALIBRATED_SATCHEL_CAPACITY) {
        cerr << "The shrine's satchel geometry is wrong for this realm.\n";
        return 1;
    }

    show_banner();
    main_menu();
    return 0;
}
