#include "clip.hpp"

int clip(int value) {
  if (value < 0) return 0;
  if (value > 1023) return 1023;
  return value;
}
