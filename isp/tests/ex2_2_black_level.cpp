#include "black_level.hpp"

#include <gtest/gtest.h>

#include <cstdint>
#include <vector>

using Pixels = std::vector<std::uint16_t>;

TEST(BlackLevel, Subtracts) {
  const isp::RawImage out = isp::black_level(isp::RawImage(3, 1, Pixels{64, 65, 1023}), 64);
  EXPECT_EQ(out.pixels(), (Pixels{0, 1, 959}));
}

TEST(BlackLevel, NeverGoesBelowZero) {
  const isp::RawImage out = isp::black_level(isp::RawImage(3, 1, Pixels{0, 60, 63}), 64);
  EXPECT_EQ(out.pixels(), (Pixels{0, 0, 0}));
}

TEST(BlackLevel, KeepsTheShape) {
  const isp::RawImage out = isp::black_level(isp::RawImage(3, 2, Pixels(6, 100)), 0);
  EXPECT_EQ(out.width(), 3);
  EXPECT_EQ(out.height(), 2);
  EXPECT_EQ(out.pixels(), Pixels(6, 100));
}
