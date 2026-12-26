#pragma once
// Supplied. Writes images that VS Code and your browser can open.
#include <cstdint>
#include <string>
#include <vector>

namespace isp {

// One byte per pixel, 0 is black and 255 is white.
void write_gray_png(const std::string& path, int width, int height, const std::vector<std::uint8_t>& pixels);

// Quick color preview of RGGB raw data: each 2 x 2 group becomes one pixel. Not a demosaic.
// white is the value of a full pixel: 1023 for untouched data, less after you subtract a black level.
void write_color_preview_png(const std::string& path, int width, int height, const std::vector<std::uint16_t>& raw, int white);

}  // namespace isp
