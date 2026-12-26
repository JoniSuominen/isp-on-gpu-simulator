#include "view.hpp"

#include <gtest/gtest.h>

#include <cstdint>
#include <vector>

using Pixels = std::vector<std::uint16_t>;
using Bytes = std::vector<std::uint8_t>;

TEST(ToEightBit, MapsTheFullRange) {
  EXPECT_EQ(isp::to_8bit(isp::RawImage(3, 1, Pixels{0, 512, 1023})), (Bytes{0, 127, 255}));
}

TEST(ToEightBit, RoundsDown) {
  EXPECT_EQ(isp::to_8bit(isp::RawImage(2, 1, Pixels{4, 5})), (Bytes{0, 1}));
}

TEST(ToEightBit, LimitsBrightPixels) {
  EXPECT_EQ(isp::to_8bit(isp::RawImage(1, 2, Pixels{1024, 65535})), (Bytes{255, 255}));
}
