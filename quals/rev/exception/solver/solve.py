#!/usr/bin/env python3
"""Static reference solver. Reads only the participant ELF, not flag.txt."""
import argparse
import json
import sys
import time
from pathlib import Path
from model import decode_book, recover, transform

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('binary', type=Path)
    args = parser.parse_args()
    target, rows = decode_book(args.binary.read_bytes())
    started = time.monotonic()
    solutions, stats = recover(target, rows)
    stats['seconds'] = round(time.monotonic() - started, 3)
    stats['printable_solutions'] = len(solutions)
    print(json.dumps(stats), file=sys.stderr)
    for solution in solutions:
        assert transform(solution, rows) == target
        print(solution.decode('ascii'))
    if len(solutions) != 1:
        raise SystemExit('Expected exactly one printable solution')
