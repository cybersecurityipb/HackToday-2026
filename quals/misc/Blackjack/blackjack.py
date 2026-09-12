import sys
import random
import time
sys.stdout.reconfigure(encoding='utf-8')

# 52 CARD DECK
Suits = ["Spade", "Club", "Heart", "Diamond"]
Ranks = ['A','2', '3', '4','5', '6', '7', '8', '9', '10', 'Jack','Queen','King']

card_deck = []
for suit in Suits:
    for rank in Ranks:
        card = f'{rank} of {suit}'
        card_deck.append(card)

# ASSIGN VALUE
values = {
    'A': 11,
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    '7': 7,
    '8': 8,
    '9': 9,
    '10': 10,
    'Jack': 10,
    'Queen': 10,
    'King': 10,
}

# HAND VALUE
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
    
# NATURAL BLACKJACK CHECKER
def is_blackjack(hand):
    if len(hand) != 2:
        return False

    rank1 = hand[0].split( ' of ')[0]
    rank2 = hand[1].split(' of ')[0]

    ten_values = ['10', 'Jack', 'Queen', 'King']

    if rank1 == 'A' and rank2 in ten_values:
        return True
    elif rank1 in ten_values and rank2 == 'A':
        return True
    else:
        return False

# DEAL ROUND
# D, P, D, P
def deal_round():
    time_seed = int(time.time())
    rng = random.Random(time_seed)

    deck_2 = card_deck.copy()
    rng.shuffle(deck_2)

    player = []
    dealer = []

    dealer.append(deck_2.pop(0)) # Up Card
    player.append(deck_2.pop(0))
    dealer.append(deck_2.pop(0)) # Hole Card
    player.append(deck_2.pop(0))
    print("----------------------------------------")
    print(f"Dealer hand: {dealer[0]}, HIDDEN.")
    print(f"Your hand: {player[0]}, {player[1]}. Total: {hand_value(player)}.")
    print("shoe_id: ", time_seed) 

    return player, dealer, deck_2, time_seed

# PLAYER TURN
def p_turn(player, deck_2):
    while True:
        choice = input("HIT or STAND? ").lower()
        if choice == "hit":
                player.append(deck_2.pop(0))
                print("----------------------------------------")
                print(f"Your hand: {', '.join(player)} (Total: {hand_value(player)})")
                if hand_value(player) > 21:
                     print("BUSTED")
                     break
                continue
        elif choice == "stand":
                break
        else:
             print("Not valid")
             continue
    return player, deck_2

# DEALER TURN
def d_turn(dealer, deck_2):
    print("----------------------------------------")
    print(f"Dealer hand: {', '.join(dealer)} (Total: {hand_value(dealer)})")
    while True:
        if hand_value(dealer) <= 16:
            dealer.append(deck_2.pop(0))
            print("Dealer HIT")
            print(f"Dealer hand: {', '.join(dealer)} (Total: {hand_value(dealer)})")
            if hand_value(dealer) > 21:
                print("BUSTED")
                break
            continue
        else:
            print("Dealer STAND")
            break
    return dealer, deck_2     

# RESOLVE
def resolve(player, dealer):
    if hand_value(player) > 21:
        return "Lose."
    elif hand_value(player) <= 21:
        if hand_value(dealer) > 21:
            return "Win."
        elif hand_value(dealer) <= 21:
            if is_blackjack(player) == True and is_blackjack(dealer) == False:
                        return "Blackjack."
            elif is_blackjack(dealer) == True and is_blackjack(player) == False:
                        return "Lose."
            elif is_blackjack(dealer) == True and is_blackjack(player) == True:
                        return "Push."
            elif hand_value(player) > hand_value(dealer):
                        return "Win."
            elif hand_value(dealer) > hand_value(player):
                        return "Lose."
            elif hand_value(dealer) == hand_value(player):
                        return "Push."         

# MAIN GAME
def main():
      balance = 100
      target = 1000000
      
      while balance > 0 and balance < target:
            print("\n" + "=" * 40)
            print("NEW ROUND")
            print("=" * 40)

            player, dealer, deck_2, seed = deal_round()
            bet = int(input(f"How much you want to bet? (1-{balance}): "))
            while not (bet >= 1 and bet <= balance):
                  bet = int(input("Invalid. Bet again: "))

            player, deck_2 = p_turn(player, deck_2)

            if hand_value(player) > 21:
                result = "Lose."
            else:
                dealer, deck_2 = d_turn(dealer, deck_2)
                result = resolve(player, dealer)
                print("----------------------------------------")
                print(result)
                        
            if result == "Win.":
                balance += bet
            elif result == "Blackjack.":
                balance += (bet*3) // 2
            elif result == "Lose.":
                balance -= bet
            elif result == "Push.":
                pass

            print("Your balance: ", balance)

      if balance >= target:
        print("HackToday26{c0n9r4t5_y0u_w0n_a9a1n5t_th3_h0u53}")
      else:
           print("You're out of chips.")
main()

