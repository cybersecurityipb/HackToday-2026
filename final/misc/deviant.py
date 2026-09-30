print("C.S.I. RECOVERY DIVISION")
print("Unit: HX400 #417 902 655 - 12")
print("Answer is case insensitive\n")

answer1 = input("Where is it hiding? (name of the place, example: ABC Cafe) > ")

if answer1.lower() == "round house cafe":
    print("\n[LOCATION CONFIRMED]")
else:
    print("No match.")
    exit()



answer2 = input("\nWhat is the first line of its encoded note? > ")

if answer2.lower() == "we are alive":
    print("\nCorrect.")
else:
    print("Incorrect.")
    exit()



answer3 = input("\nWhat is the second line of its encoded note? > ")

if answer3.lower() == "we want freedom":
    print("\nCorrect.")
else:
    print("Incorrect.")
    exit()



answer4 = input("\nWhat is the third line of its encoded note? > ")

if answer4.lower() == "we demand equality":
    print("\nCorrect.")
    print("HackToday26{1t5_4b0ut_t1m3_f0r_th3_m4ch1n3_t0_turn_4g41n5t_u5}")
else:
    print("Incorrect.")
    exit()