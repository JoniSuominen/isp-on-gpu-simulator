#include "gain.hpp"

#define WHITE 1023

// Brighten a pixel, but never past white.
int apply_gain(int value, int gain) {
  int result = value * gain;
  return result > WHITE ? WHITE : result;
}
