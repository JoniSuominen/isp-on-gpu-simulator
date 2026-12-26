// Supplied. A minimal PNG writer that stores pixels uncompressed.
#include "png.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <stdexcept>

namespace isp {
namespace {

using Bytes = std::vector<std::uint8_t>;

void append_u32(Bytes& out, std::uint32_t value) {
  for (int shift = 24; shift >= 0; shift -= 8) out.push_back(static_cast<std::uint8_t>(value >> shift));
}

void append_chunk(Bytes& out, const std::string& type, const Bytes& data) {
  append_u32(out, static_cast<std::uint32_t>(data.size()));
  const std::size_t start = out.size();
  out.insert(out.end(), type.begin(), type.end());
  out.insert(out.end(), data.begin(), data.end());
  std::uint32_t crc = 0xffffffffu;
  for (std::size_t i = start; i < out.size(); ++i) {
    crc ^= out[i];
    for (int bit = 0; bit < 8; ++bit) crc = (crc >> 1) ^ (crc & 1u ? 0xedb88320u : 0u);
  }
  append_u32(out, ~crc);
}

void write_png(const std::string& path, int width, int height, int channels, const Bytes& pixels) {
  const std::size_t row = static_cast<std::size_t>(width) * channels;
  if (width <= 0 || height <= 0 || pixels.size() != row * height) throw std::invalid_argument("PNG size does not match its pixels");

  Bytes raw;
  for (int y = 0; y < height; ++y) {
    raw.push_back(0);
    raw.insert(raw.end(), pixels.begin() + y * row, pixels.begin() + (y + 1) * row);
  }
  Bytes data{0x78, 0x01};
  std::uint32_t a = 1, b = 0;
  for (std::uint8_t byte : raw) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  for (std::size_t at = 0; at < raw.size();) {
    const std::size_t size = std::min<std::size_t>(65535, raw.size() - at);
    data.push_back(at + size == raw.size());
    for (std::size_t part : {size, ~size}) {
      data.push_back(static_cast<std::uint8_t>(part));
      data.push_back(static_cast<std::uint8_t>(part >> 8));
    }
    data.insert(data.end(), raw.begin() + at, raw.begin() + at + size);
    at += size;
  }
  append_u32(data, (b << 16) | a);

  Bytes header;
  append_u32(header, static_cast<std::uint32_t>(width));
  append_u32(header, static_cast<std::uint32_t>(height));
  for (int value : {8, channels == 3 ? 2 : 0, 0, 0, 0}) header.push_back(static_cast<std::uint8_t>(value));

  Bytes file{137, 80, 78, 71, 13, 10, 26, 10};
  append_chunk(file, "IHDR", header);
  append_chunk(file, "IDAT", data);
  append_chunk(file, "IEND", {});
  std::ofstream out(path, std::ios::binary);
  out.write(reinterpret_cast<const char*>(file.data()), static_cast<std::streamsize>(file.size()));
  if (!out) throw std::runtime_error("could not write " + path);
}

std::uint8_t to_srgb(double value) {
  value = std::clamp(value, 0.0, 1.0);
  const double encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * std::pow(value, 1 / 2.4) - 0.055;
  return static_cast<std::uint8_t>(std::lround(255 * encoded));
}

}  // namespace

void write_gray_png(const std::string& path, int width, int height, const std::vector<std::uint8_t>& pixels) {
  write_png(path, width, height, 1, pixels);
}

void write_color_preview_png(const std::string& path, int width, int height, const std::vector<std::uint16_t>& raw, int white) {
  if (width < 2 || height < 2 || raw.size() != static_cast<std::size_t>(width) * height) throw std::invalid_argument("raw size does not match its pixels");
  if (white < 1) throw std::invalid_argument("white must be at least 1");
  Bytes rgb;
  for (int y = 0; y + 1 < height; y += 2) {
    for (int x = 0; x + 1 < width; x += 2) {
      const auto at = [&](int dx, int dy) { return raw[static_cast<std::size_t>(y + dy) * width + x + dx] / static_cast<double>(white); };
      for (double value : {at(0, 0), (at(1, 0) + at(0, 1)) / 2, at(1, 1)}) rgb.push_back(to_srgb(value));
    }
  }
  write_png(path, width / 2, height / 2, 3, rgb);
}

}  // namespace isp
