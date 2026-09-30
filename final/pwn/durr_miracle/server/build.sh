#!/usr/bin/env bash
set -euo pipefail

CXX="${CXX:-g++}"
CXXFLAGS=(
  -std=c++17
  -O0
  -fno-stack-protector
  -Wall
  -Wextra
)

"$CXX" "${CXXFLAGS[@]}" -o durr_miracle_unstripped durr_miracle.cpp
./durr_miracle_unstripped --calibrate
strip --strip-all durr_miracle_unstripped -o durr_miracle
unlink durr_miracle_unstripped
