#!/usr/bin/env bash
# Checks Part 0, before you have a build system. Usage: bash isp/check.sh 0.2
cd "$(dirname "$0")" || exit 1

fail() { echo "FAIL  $exercise"; echo "$1"; exit 1; }
need() { [ -f "build/$1" ] || fail "isp/build/$1 does not exist yet."; }
have() { command -v "$1" >/dev/null 2>&1 || fail "$1 not found. See Setup in Part 0."; }

check_0_1() {
  have git; have g++; have cmake
  printf '#include <span>\nint main() { std::span<int> s; return (int)s.size(); }\n' |
    g++ -std=c++20 -x c++ -fsyntax-only - || fail "g++ can't compile C++20. Install a newer one."
  local version major minor
  version=$(cmake --version | sed -n '1s/[^0-9]*//p')
  IFS=. read -r major minor _ <<< "$version"
  [ "$major" -gt 3 ] || { [ "$major" -eq 3 ] && [ "$minor" -ge 24 ]; } || fail "CMake $version is too old. You need 3.24 or newer."
  case "$PWD" in /mnt/*) echo "Note: this folder is on the Windows disk, which is slow from WSL. Clone into your Linux home instead." ;; esac
}

check_0_2() {
  need gain.ii; need gain.s; need gain.o
  grep -q '^# [0-9]' build/gain.ii && grep -q apply_gain build/gain.ii && ! grep -q '#include' build/gain.ii ||
    fail "gain.ii is not the preprocessed gain.cpp. Use g++ -E."
  grep -qE '^_*Z10apply_gainii:' build/gain.s || fail "gain.s has no assembly for apply_gain. Use g++ -S."
  nm build/gain.o 2>/dev/null | grep -q 'T _*Z10apply_gainii' || fail "gain.o is not an object file with apply_gain. Use g++ -c."
}

check_0_3() {
  need main.o; need lab
  local got; got=$(./build/lab)
  [ "$got" = 300 ] || fail "lab should print 300. It printed: $got"
}

# Finds the failing step by running g++, so the answers are not written here.
failing_step() {
  if ! g++ -std=c++20 -E "$1" >/dev/null 2>&1; then echo preprocessor
  elif ! g++ -std=c++20 -fsyntax-only "$1" >/dev/null 2>&1; then echo compiler
  else echo linker; fi
}

check_0_4() {
  need answers.txt
  local wrong="" letter answer
  for letter in a b c; do
    answer=$(tr 'A-Z\r' 'a-z ' < build/answers.txt | sed -n "s/^ *$letter *: *\([a-z]*\).*/\1/p" | head -1)
    [ "$answer" = "$(failing_step "lab/broken_$letter.cpp")" ] || wrong="$wrong $letter"
  done
  [ -z "$wrong" ] || fail "Not right yet:$wrong. Run the steps one at a time and see which one stops."
}

check_0_5() {
  need sum
  nm build/sum | grep -q __asan_ || fail "isp/build/sum was built without -fsanitize=address."
  local got; got=$(./build/sum 2>&1)
  case "$got" in
    *AddressSanitizer*) fail "The sanitizer still finds a bug:
$(echo "$got" | grep -m2 -E 'ERROR|sum.cpp')" ;;
    100) ;;
    *) fail "sum should print 100. It printed: $got" ;;
  esac
}

case "$1" in 0.[1-5]) ;; *) echo "Usage: bash isp/check.sh 0.1   (0.1 to 0.5)"; exit 2 ;; esac
for step in 1 2 3 4 5; do
  exercise="0.$step"
  "check_0_$step"
  echo "PASS  $exercise"
  [ "$exercise" = "$1" ] && exit 0
done
