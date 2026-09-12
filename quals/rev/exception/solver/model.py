"""Author's reconstructed semantics, independent of the C++ implementation.
The public artifact is the ELF, not this model. No flag is stored here.
"""
import struct

MAGIC = bytes.fromhex('9d4c581e454826a7')
WIDTH = 54
COUNT = 108
ROW_SIZE = 10
# Actual C++ RTTI inheritance pairs, indexed by throw-site selector.
PARENTS = [(2, 5), (0, 3), (4, 1), (2, 0), (5, 1), (4, 3),
           (0, 5), (2, 1), (4, 5), (0, 1), (2, 3), (1, 3),
           (0, 4), (3, 5), (1, 2), (3, 4)]
INNER = (2, 0, 4)
OUTER = (5, 1, 3)


def rol(x, n):
    x &= 255
    n &= 7
    return ((x << n) | (x >> ((8 - n) & 7))) & 255


def ror(x, n):
    return rol(x, -n)


def decode_book(binary):
    # Scan only ELF PROGBITS sections, not arbitrary file tails.
    if binary[:6] != b'\x7fELF\x02\x01':
        raise ValueError('Expected little-endian ELF64')
    shoff = struct.unpack_from('<Q', binary, 40)[0]
    shsize, shnum = struct.unpack_from('<HH', binary, 58)
    candidates = []
    for i in range(shnum):
        sh = shoff + i * shsize
        if struct.unpack_from('<I', binary, sh + 4)[0] != 1:
            continue
        off, size = struct.unpack_from('<QQ', binary, sh + 24)
        section = binary[off:off + size]
        pos = section.find(MAGIC)
        if pos >= 0:
            candidates.append(off + pos)
    if len(candidates) != 1:
        raise ValueError(f'Expected one archive, found {len(candidates)}')
    pos = candidates[0]
    width, count, version = struct.unpack_from('<HHI', binary, pos + 8)
    if (width, count, version) != (WIDTH, COUNT, 2):
        raise ValueError('Unsupported archive format')
    pos += 16
    target = binary[pos:pos + width]
    pos += width
    rows = [tuple(binary[pos+i*ROW_SIZE:pos+(i+1)*ROW_SIZE]) for i in range(count)]
    if any(len(row) != ROW_SIZE or len(set(row[:4])) != 4 or max(row[:4]) >= width for row in rows):
        raise ValueError('Invalid transaction descriptors')
    return target, rows


def route_of(state, row):
    a, b, c, d, k0, k1, k2, k3, salt, perm = row
    return ((rol(state[a] ^ k0, k1) + state[b] + k3) ^ salt) & 15


def events(state, row, forced_route=None):
    a, b, c, d, k0, k1, k2, k3, salt, perm = row
    av, bv = state[a], state[b]
    route = ((rol(av ^ k0, k1) + bv + k3) ^ salt) & 15
    if forced_route is not None:
        route = forced_route
    proof = ((route * 13 + k0) ^ k3) & 255
    ticket = proof
    sequence = []
    def emit(role, depth, initial):
        kind = (ticket + route * 3 + role * 5 + depth * 7 + initial * 11 + perm) % 6
        tweak = k2 ^ ((ticket + 17 * role + 29 * depth + 31 * initial) & 255)
        sequence.append((kind, tweak, role, depth, initial, route))
    emit(0, 0, 0)  # normally destroyed probe
    emit(1, 1, 0)  # leaf cleanup during original throw
    family = PARENTS[route]
    inner = next((i for i, parent in enumerate(INNER) if parent in family), 3)
    ticket = rol(proof ^ ((0x31 + 0x27 * inner) & 255), inner + 1) ^ k1
    emit(2, 0, 0)  # inner handler, before rethrow
    emit(3, 1, 0)  # middle cleanup during rethrow
    emit(4, 2, 1)  # second live exception inside a destructor
    emit(5, 1, 1)  # nested exception caught; original still unwinding
    # The e0 arm can throw a copied base, changing both dynamic type and proof.
    if inner == 1 and salt & 1:
        family = (0,)
        proof = rol(proof ^ k2, 1)
    outer = next((i for i, parent in enumerate(OUTER) if parent in family), 3)
    ticket = ((ticket + proof + 0x53 + outer * 0x19) & 255) ^ k3
    emit(6, 0, 0)  # outer handler
    emit(7, 0, 0)  # normal destruction after outer handler
    return sequence


def primitive(state, row, kind, tweak, reverse=False):
    a, b, c, d, k0, k1, *_ = row
    av, bv, x, y = state[a], state[b], state[c], state[d]
    r, s = 1 + (k0 & 7), 1 + (k1 & 7)
    if not reverse:
        if kind == 0:
            x = (x + rol(y ^ av ^ tweak, r) + k1) & 255
        elif kind == 1:
            y ^= rol(x + bv + tweak, s)
        elif kind == 2:
            x = rol(x ^ ((av + tweak) & 255), r)
            y = (y + (x ^ bv ^ k0)) & 255
        elif kind == 3:
            x, y = y ^ ((av + k0 + tweak) & 255), rol(x + bv + k1, r)
        elif kind == 4:
            y = (y * ((k0 ^ av) | 1) + (x ^ tweak) + bv) & 255
        elif kind == 5:
            x ^= rol(y + av + tweak, r)
            y = rol(y ^ ((bv + k1) & 255), s)
    else:
        if kind == 0:
            x = (x - rol(y ^ av ^ tweak, r) - k1) & 255
        elif kind == 1:
            y ^= rol(x + bv + tweak, s)
        elif kind == 2:
            y = (y - (x ^ bv ^ k0)) & 255
            x = ror(x, r) ^ ((av + tweak) & 255)
        elif kind == 3:
            x, y = (ror(y, r) - bv - k1) & 255, x ^ ((av + k0 + tweak) & 255)
        elif kind == 4:
            y = ((y - (x ^ tweak) - bv) * pow((k0 ^ av) | 1, -1, 256)) & 255
        elif kind == 5:
            y = ror(y, s) ^ ((bv + k1) & 255)
            x ^= rol(y + av + tweak, r)
    state[c], state[d] = x, y


def exchange(state, row, event):
    _, _, role, depth, initial, route = event
    lane = (route + role + 2 * initial + int(depth > initial)) & 3
    a = row[1] if lane & 1 else row[0]
    b = row[3] if lane & 2 else row[2]
    state[a], state[b] = state[b], state[a]


def apply_event(state, row, event, reverse=False):
    kind, tweak, *_ = event
    if reverse:
        exchange(state, row, event)
        primitive(state, row, kind, tweak, True)
    else:
        primitive(state, row, kind, tweak)
        exchange(state, row, event)


def transform(data, rows):
    state = bytearray(data)
    if len(state) != WIDTH:
        raise ValueError(f'Expected {WIDTH} bytes')
    for row in rows:
        for event in events(state, row):
            apply_event(state, row, event)
    return bytes(state)


def invert_round(data, row, route):
    state = bytearray(data)
    for event in reversed(events(state, row, route)):
        apply_event(state, row, event, True)
    return bytes(state) if route_of(state, row) == route else None


def recover(target, rows):
    """Enumerate every printable preimage, no assumed flag prefix or alphabet.
    A byte outside all remaining round footprints can no longer change, so
    applying the public printable-ASCII constraint to that byte is sound.
    """
    schedules = [[list(reversed(events(bytes(WIDTH), row, r))) for r in range(16)] for row in rows]
    untouched = []
    affected = set()
    for row in rows:
        untouched.append([j for j in range(WIDTH) if j not in affected])
        affected.update(row[:4])
    stats = {'visited': 0, 'attempts': 0, 'max_frontier': 0}
    solutions = []
    stack = [(len(rows)-1, bytes(target))]
    while stack:
        stats['max_frontier'] = max(stats['max_frontier'], len(stack))
        index, data = stack.pop()
        stats['visited'] += 1
        if index < 0:
            solutions.append(data)
            continue
        row = rows[index]
        for route in range(16):
            stats['attempts'] += 1
            state = bytearray(data)
            for event in schedules[index][route]:
                apply_event(state, row, event, True)
            if route_of(state, row) != route:
                continue
            if any(not 32 <= state[j] <= 126 for j in untouched[index]):
                continue
            stack.append((index-1, bytes(state)))
    return solutions, stats
