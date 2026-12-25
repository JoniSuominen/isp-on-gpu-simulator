// Supplied for exercise 1.5. Do not edit: it defines the class you need to write.
#include "../src/raw_image.hpp"

#include <cstdint>
#include <iostream>
#include <stdexcept>
#include <vector>

int failures = 0;

void check(bool ok, const char* what) {
  std::cout << (ok ? "PASS  " : "FAIL  ") << what << '\n';
  if (!ok) ++failures;
}

template <typename Error, typename Action>
bool throws(Action action) {
  try { action(); } catch (const Error&) { return true; } catch (...) {}
  return false;
}

int main() {
  // 3 wide, 2 high: a non-square image exposes swapped x and y.
  const isp::RawImage image(3, 2, std::vector<std::uint16_t>{10, 11, 12, 20, 21, 22});

  check(image.width() == 3 && image.height() == 2, "reports width and height");
  check(image.at(0, 0) == 10, "first pixel");
  check(image.at(2, 0) == 12, "end of first row");
  check(image.at(0, 1) == 20, "start of second row");
  check(image.at(2, 1) == 22, "last pixel");
  check(throws<std::out_of_range>([&] { (void)image.at(3, 0); }), "x == width throws out_of_range");
  check(throws<std::out_of_range>([&] { (void)image.at(0, 2); }), "y == height throws out_of_range");
  check(throws<std::out_of_range>([&] { (void)image.at(-1, 1); }), "negative x throws out_of_range");
  check(throws<std::out_of_range>([&] { (void)image.at(0, -1); }), "negative y throws out_of_range");
  check(throws<std::invalid_argument>([] { isp::RawImage(3, 2, std::vector<std::uint16_t>(5)); }),
        "wrong pixel count throws invalid_argument");
  check(throws<std::invalid_argument>([] { isp::RawImage(-3, -2, std::vector<std::uint16_t>(6)); }),
        "negative dimensions throw invalid_argument");

  std::cout << (failures == 0 ? "ALL PASS\n" : "NOT YET\n");
  return failures == 0 ? 0 : 1;
}
