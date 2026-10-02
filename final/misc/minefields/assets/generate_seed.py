"""Generate challenge/hint.png: solved minesweeper board + seed hidden di LSB."""
import os
import sys
import json
import warnings
from PIL import Image, ImageDraw

warnings.filterwarnings("ignore", category=DeprecationWarning)

from game import generate_playable_board, SIZE, find_reference_log

SEED = os.environ.get("SEED", "375386")
FLAG = os.environ.get("FLAG", "1_l0v3_m1n3swEeper<3")
CELL = 34
PADDING = 24
HEADER = 64

NUM_COLORS = {
    1: (59, 130, 246), 2: (34, 197, 94), 3: (239, 68, 68),
    4: (168, 85, 247), 5: (249, 115, 22), 6: (20, 184, 166),
    7: (236, 72, 153), 8: (148, 163, 184),
}


def make_hint_image(seed=None, flag=None, output="challenge/hint.png"):
    if seed is None:
        seed = SEED
    if flag is None:
        flag = FLAG

    os.makedirs(os.path.dirname(output), exist_ok=True)

    # cari seed yang board-nya punya reference log valid:
    # 2*len(flag) cell distinct yang pair-nilainya decode ke FLAG
    chosen_seed = None
    chosen_actual_seed = None
    reference = None
    charset = None
    chosen_mines = None
    chosen_nums = None

    candidates = [seed]
    if "_" not in seed:
        candidates += [f"{seed}_{i}" for i in range(1, 200)]

    for candidate in candidates:
        m, n, act_seed = generate_playable_board(candidate)
        res = find_reference_log(m, n, flag)
        if res is not None:
            chosen_seed = candidate
            chosen_actual_seed = act_seed
            chosen_mines = m
            chosen_nums = n
            reference, charset = res
            break

    if chosen_seed is None:
        raise RuntimeError(f"Tidak ada seed dengan reference log valid untuk flag: {flag}")

    with open("challenge/reference_log.json", "w", encoding="utf-8") as f:
        json.dump({"seed": chosen_seed, "moves": reference}, f, indent=2)
    with open("challenge/charset.json", "w", encoding="utf-8") as f:
        json.dump({"charset": charset}, f, indent=2)

    print(f"[+] Chosen seed: {chosen_seed}")
    print(f"[+] reference_log.json: {len(reference)} moves")
    print(f"[+] charset.json saved")

    # Gunakan decoy board untuk visual agar posisi ranjau tidak bisa dicontek dari gambar
    from game import generate_board
    decoy_mines, decoy_nums = generate_board("decoy_sample_board_999")
    draw_mines = decoy_mines
    draw_nums = decoy_nums
    seed_to_embed = chosen_seed

    W = SIZE * CELL + PADDING * 2
    H = SIZE * CELL + PADDING * 2 + HEADER
    img = Image.new("RGB", (W, H), (15, 23, 42))
    draw = ImageDraw.Draw(img)

    draw.rectangle([0, 0, W, HEADER - 10], fill=(30, 41, 59))
    draw.text((PADDING, 22), "MINEFIELDS - sample board", fill=(226, 232, 240))

    for r in range(SIZE):
        for c in range(SIZE):
            x = PADDING + c * CELL
            y = PADDING + HEADER + r * CELL
            if draw_mines[r][c] == 1:
                draw.rectangle([x, y, x + CELL - 3, y + CELL - 3], fill=(239, 68, 68))
                draw.text((x + 10, y + 8), "*", fill=(255, 255, 255))
            else:
                shade = (30, 41, 59) if (r + c) % 2 == 0 else (51, 65, 85)
                draw.rectangle([x, y, x + CELL - 3, y + CELL - 3], fill=shade)
                if draw_nums[r][c] > 0:
                    draw.text((x + 12, y + 8), str(draw_nums[r][c]),
                              fill=NUM_COLORS.get(draw_nums[r][c], (226, 232, 240)))

    # --- LSB stego: sisipkan seed + delimiter 0x00 ---
    seed_bytes = seed_to_embed.encode("utf-8") + b"\x00"
    bits = []
    for b in seed_bytes:
        bits.extend((b >> i) & 1 for i in range(7, -1, -1))
    while len(bits) % 3 != 0:
        bits.append(0)

    try:
        pixels = list(img.getdata())
    except AttributeError:
        pixels = list(img.get_flattened_data())

    new_pixels = []
    bit_idx = 0
    for (r, g, b) in pixels:
        if bit_idx + 2 < len(bits):
            r = (r & 0xFE) | bits[bit_idx]
            g = (g & 0xFE) | bits[bit_idx + 1]
            b = (b & 0xFE) | bits[bit_idx + 2]
            bit_idx += 3
        new_pixels.append((r, g, b))

    img.putdata(new_pixels)
    img.save(output)
    print(f"[+] Saved {output}")
    print(f"[+] Embedded seed: {seed_to_embed}")
    print(f"[+] Board seed actually used: {chosen_actual_seed}")

    # Self-test verification:
    decoded_flag = "".join(
        charset[reference[i]["value"] * 9 + reference[i + 1]["value"]]
        for i in range(0, len(reference) - 1, 2)
    )
    if decoded_flag != flag:
        raise ValueError(f"Self-test failed: decoded '{decoded_flag}' != target '{flag}'")
    print(f"[+] Self-test PASSED: Decoded flag matches target '{decoded_flag}' exactly!")


if __name__ == "__main__":
    cli_flag = sys.argv[1] if len(sys.argv) > 1 else None
    cli_seed = sys.argv[2] if len(sys.argv) > 2 else None
    make_hint_image(seed=cli_seed, flag=cli_flag)
