# Solution - Minefields

## Overview

```text
hint.png -> LSB extraction -> seed -> Minesweeper game -> browser console -> flag
```

## Step 1: Extract the Seed from `hint.png`

`hint.png` is an ordinary RGB image that stores the game seed using LSB
steganography. The least significant bit of each R, G, and B channel forms a
seed string terminated by a `0x00` byte.

Save the following script as `extract.py` next to `hint.png`, then run it:

```python
from PIL import Image

img = Image.open("hint.png").convert("RGB")

bits = []
for r, g, b in img.getdata():
    bits.append(r & 1)
    bits.append(g & 1)
    bits.append(b & 1)

data = bytearray()
for i in range(0, len(bits) - 7, 8):
    byte = 0
    for j in range(8):
        byte = (byte << 1) | bits[i + j]
    if byte == 0:
        break
    data.append(byte)

seed = data.decode("utf-8")
print(f"[+] Seed found: {seed}")
```

```bash
pip install pillow
python extract.py
```

Output:

```text
[+] Seed found: 375386
```

## Step 2: Start the Game

1. Open the challenge URL in a browser.
2. Enter the seed: `375386`.
3. Click `START`.

A 16x16 Minesweeper board with 38 mines will appear.

> `hint.png` is not the actual mine map. The mines in the image do not match
> the generated game board, so the board must be solved normally.

## Step 3: Clear the Board

Reveal all 218 safe cells.

- Left-click a cell to reveal it.
- Right-click a cell to toggle a flag.
- A `0` cell automatically reveals its adjacent area.
- If a mine is triggered, click `RETRY`; the board remains the same.

After clearing the board, the page displays:

```text
Board Cleared
Minefields remember when you found the mines.
GET /api/log  .  GET /api/extract
```

## Step 4: Decode the Flag in the Browser Console

After the board is cleared, two endpoints become available only in the winning
browser session. Stay on the same tab, open Developer Tools, and select the
Console tab.

### `/api/log`

`/api/log` returns a list of recorded moves. Each move contains the cell
coordinates and its `value`: the Minesweeper number shown on that safe cell
(from 0 to 8).

```json
{
  "moves": [
    {"r": 0, "c": 0, "t": 1000, "value": 0},
    {"r": 0, "c": 1, "t": 1137, "value": 0},
    {"r": 0, "c": 3, "t": 1274, "value": 1},
    {"r": 1, "c": 4, "t": 1411, "value": 2}
  ]
}
```

The relevant field is `value`, not the coordinates.

### `/api/extract`

`/api/extract` provides the decoding hint and a charset, an 81-character
substitution table:

```json
{
  "hint": "Minefields remember your last moves. Pair the values: index = v1 * 9 + v2",
  "charset": "...",
  "example": "v1=1, v2=2 -> index=11 -> charset[11]"
}
```

Pair consecutive move values. For each pair, calculate:

```text
index = v1 * 9 + v2
character = charset[index]
```

Each value is between 0 and 8, so a pair represents a two-digit base-9 number:

```text
(0, 0) -> 0 * 9 + 0 = 0
(0, 1) -> 0 * 9 + 1 = 1
(1, 2) -> 1 * 9 + 2 = 11
(3, 4) -> 3 * 9 + 4 = 31
(8, 8) -> 8 * 9 + 8 = 80
```

There are 9 x 9 = 81 possible pairs, matching the 81-character charset. The
40 recorded moves form 20 pairs, which decode to 20 flag characters.

Run this in the browser console:

```javascript
(async () => {
    const log = (await (await fetch("/api/log")).json()).moves;
    const ex = await (await fetch("/api/extract")).json();
    let flag = "";

    for (let i = 0; i < log.length - 1; i += 2) {
        flag += ex.charset[log[i].value * 9 + log[i + 1].value];
    }

    console.log(flag);
})();
```

Output:

```text
1_l0v3_m1n3swEeper<3
```

## Flag

```text
1_l0v3_m1n3swEeper<3
```
