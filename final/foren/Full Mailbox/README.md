# Full Maillbox

## Author

ZamanVahlevi

## Categories

Digital Forensics

## Description

The document export service stopped responding before recovery note was saved. An operator captured its state before restarting it. Find that missing thing.


## Hint

- The document never made it to disk.
- Inspect the document writer’s pending messages.
- The writer references a buffer holding more pieces.
- https://github.com/erlang/otp/blob/OTP-25.3.2.8/lib/observer/src/crashdump_viewer.erl#L2845


## Flag
```
HackToday26{s1mpl3_d1mpl3_pr3tty_3z}
