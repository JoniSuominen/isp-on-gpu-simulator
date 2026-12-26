// Supplied. Writes the fake sensor data to a file: 16-bit, little-endian, no header.
#include "scene.hpp"

#include <fstream>

int main(int argc, char** argv) {
  if (argc != 2) return 1;
  std::ofstream file(argv[1], std::ios::binary);
  for (std::uint16_t value : isp::make_scene()) {
    file.put(static_cast<char>(value & 0xff));
    file.put(static_cast<char>(value >> 8));
  }
  return file ? 0 : 1;
}
