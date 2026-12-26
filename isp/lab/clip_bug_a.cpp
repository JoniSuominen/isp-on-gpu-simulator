// Has a bug on purpose. Try writing your test before you look.
#include "clip.hpp"

int clip(int value) {
  if (value > 1023) return 1023;
  return value;
}
