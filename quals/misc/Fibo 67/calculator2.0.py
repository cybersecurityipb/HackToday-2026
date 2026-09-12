# DESC
print("Has your brain rotted yet?")
print("This calculator should only do an addition operation. But clearly there's something wrong in it. Wonder how you'll get a 67.")
print("1 + 1 =", 1) 
print("2 + 3 =", 7) 
print("4 + 2 =", 9) 
print("5 + 3 =", 17) 
print("7 + 4 =", 31) 
print("9 + 5 =", 50) 
print("8 + 4 =", 40 ) 
print("A + B =", 67)  
try:
    a = int(input("Enter A: "))
    b = int(input("Enter B: "))
except KeyboardInterrupt:
    print("\nCalculator closed.")
    exit()

result = (a*b) + 13

if result == 67:
    print("Correct!")
    print("HackToday26{gu3ss_y0ur_br41n_h45nt_r0tt3d_3n0ugh}")
else:
    print("Wrong!")