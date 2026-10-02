import random
import socket

# ---------------- Game logic (mirrors your server) ----------------

values = {
    'A': 11, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7,
    '8': 8, '9': 9, '10': 10, 'Jack': 10, 'Queen': 10, 'King': 10,
}

def hand_value(hand):
    total = 0
    aces = 0
    for card in hand:
        rank = card.split(' of ')[0]
        total += values[rank]
        if rank == 'A':
            aces += 1
    while total > 21 and aces > 0:
        total -= 10
        aces -= 1
    return total

def is_blackjack(hand):
    if len(hand) != 2:
        return False
    rank1 = hand[0].split(' of ')[0]
    rank2 = hand[1].split(' of ')[0]
    ten_values = ['10', 'Jack', 'Queen', 'King']
    if rank1 == 'A' and rank2 in ten_values:
        return True
    elif rank1 in ten_values and rank2 == 'A':
        return True
    return False

def resolve(player, dealer):
    if hand_value(player) > 21:
        return "Lose."
    elif hand_value(dealer) > 21:
        return "Win."
    elif is_blackjack(player) and not is_blackjack(dealer):
        return "Blackjack."
    elif is_blackjack(dealer) and not is_blackjack(player):
        return "Lose."
    elif is_blackjack(dealer) and is_blackjack(player):
        return "Push."
    elif hand_value(player) > hand_value(dealer):
        return "Win."
    elif hand_value(dealer) > hand_value(player):
        return "Lose."
    else:
        return "Push."

# ---------------- Exploit: predict the shoe from the leaked seed ----------------

def predict_shoe(seed):
    Suits = ["Spade", "Club", "Heart", "Diamond"]
    Ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King']

    card_deck = []
    for suit in Suits:
        for rank in Ranks:
            card_deck.append(f'{rank} of {suit}')

    deck = card_deck.copy()
    rng = random.Random(seed)
    rng.shuffle(deck)
    return deck

def predict_deal(seed):
    deck = predict_shoe(seed)
    player = []
    dealer = []

    dealer.append(deck.pop(0))  # up card
    player.append(deck.pop(0))
    dealer.append(deck.pop(0))  # hole card
    player.append(deck.pop(0))

    return player, dealer, deck

def dealer_final(dealer, deck):
    dealer = dealer.copy()
    deck = deck.copy()
    while hand_value(dealer) <= 16:
        dealer.append(deck.pop(0))
    return dealer

def find_max_hits(player, deck):
    temp_player = player.copy()
    temp_deck = deck.copy()
    hits = 0
    while hand_value(temp_player) < 21 and len(temp_deck) > 0:
        temp_player.append(temp_deck.pop(0))
        hits += 1
    return hits

RESULT_RANK = {"Blackjack.": 3, "Win.": 2, "Push.": 1, "Lose.": 0}

def best_play(player, dealer, deck):
    max_hits = find_max_hits(player, deck)
    best_result = None
    best_hits = 0

    for hits in range(0, max_hits + 1):
        temp_player = player.copy()
        temp_deck = deck.copy()
        for _ in range(hits):
            temp_player.append(temp_deck.pop(0))

        if hand_value(temp_player) > 21:
            result = "Lose."
        else:
            temp_dealer = dealer_final(dealer, temp_deck)
            result = resolve(temp_player, temp_dealer)

        if best_result is None or RESULT_RANK[result] > RESULT_RANK[best_result]:
            best_result = result
            best_hits = hits

    return best_result, best_hits

# ---------------- Networking ----------------

class Conn:
    def __init__(self, host, port):
        self.sock = socket.create_connection((host, port))
        self.buf = b""

    def readline(self):
        while b"\n" not in self.buf:
            self.sock.settimeout(1.0)
            try:
                chunk = self.sock.recv(4096)
            except socket.timeout:
                break
            if not chunk:
                break
            self.buf += chunk

        line, sep, rest = self.buf.partition(b"\n")
        self.buf = rest
        return line.decode()

    def send(self, text):
        self.sock.sendall((text + "\n").encode())

def extract_number(line):
    parts = line.split(":")
    return int(parts[1].strip())

# ---------------- Main solver loop ----------------

def main():
    c = Conn("103.160.213.168", 32881)

    pending_actions = []
    pending_bet = 1
    balance = 100

    while True:
        line = c.readline()
        print(line)

        if "shoe_id:" in line:
            seed = extract_number(line)
            player, dealer, deck = predict_deal(seed)
            result, hits = best_play(player, dealer, deck)

            pending_bet = balance if result in ("Win.", "Blackjack.") else 1
            pending_actions = ["hit"] * hits + ["stand"]
            print(f"[solver] seed={seed} predicted={result} hits={hits} bet={pending_bet}")

        elif "How much you want to bet?" in line:
            c.send(str(pending_bet))

        elif "HIT or STAND?" in line:
            action = pending_actions.pop(0)
            c.send(action)

        elif "Your balance:" in line:
            balance = extract_number(line)
            print(f"[solver] balance updated to {balance}")

        elif "HackToday26{" in line:
            print("FLAG FOUND:", line)
            break

        elif "out of chips" in line:
            print("[solver] busted out, no flag this run")
            break

if __name__ == "__main__":
    main()
