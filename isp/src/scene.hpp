#pragma once
// Supplied. A fake sensor: 256 x 192 pixels, 10-bit, RGGB, black level 64.
#include <cstdint>
#include <vector>

namespace isp {

constexpr int scene_width = 256;
constexpr int scene_height = 192;

std::vector<std::uint16_t> make_scene();

}  // namespace isp
