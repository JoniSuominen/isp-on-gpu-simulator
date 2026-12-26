// Supplied. Deterministic synthetic data, not a real capture.
#include "scene.hpp"

#include <algorithm>
#include <cmath>

namespace isp {

std::vector<std::uint16_t> make_scene() {
  constexpr double patches[12][3] = {  // linear RGB of invented patches
      {0.45, 0.20, 0.12}, {0.75, 0.50, 0.38}, {0.15, 0.25, 0.50}, {0.15, 0.30, 0.10},
      {0.85, 0.35, 0.05}, {0.08, 0.12, 0.60}, {0.80, 0.70, 0.05}, {0.65, 0.08, 0.10},
      {0.05, 0.05, 0.05}, {0.25, 0.25, 0.25}, {0.55, 0.55, 0.55}, {0.95, 0.95, 0.95}};
  constexpr double sensitivity[3] = {0.55, 1.0, 0.7};
  constexpr double black = 64, white = 1023, half_w = scene_width / 2.0, half_h = scene_height / 2.0;

  std::uint32_t seed = 1;
  const auto random = [&] { return (seed = seed * 1664525u + 1013904223u) / 4294967296.0; };

  std::vector<std::uint16_t> pixels;
  pixels.reserve(scene_width * scene_height);
  for (int y = 0; y < scene_height; ++y) {
    for (int x = 0; x < scene_width; ++x) {
      const int color = y % 2 + x % 2;  // R=0, G=1, B=2
      const bool gap = x % 64 < 4 || y % 64 < 4;
      const bool lamp = x >= 216 && x < 232 && y >= 152 && y < 168;  // too bright: every color clips
      const double light = lamp ? 4 : gap ? 0.02 : patches[y / 64 * 4 + x / 64][color];
      const double dx = x - half_w, dy = y - half_h;
      const double r2 = (dx * dx + dy * dy) / (half_w * half_w + half_h * half_h);
      const double signal = light * sensitivity[color] * (1 - 0.35 * r2) * (white - black);
      const double first = random(), second = random();
      const double noise = (first + second - 1) * (3 + std::sqrt(signal) * 0.5);
      pixels.push_back(static_cast<std::uint16_t>(std::clamp(std::floor(black + signal + noise + 0.5), 0.0, white)));
    }
  }
  return pixels;
}

}  // namespace isp
