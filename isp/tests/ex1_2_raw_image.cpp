#include "raw_image.hpp"

#include <gtest/gtest.h>

#include <cstdint>
#include <stdexcept>
#include <vector>

using Pixels = std::vector<std::uint16_t>;

// 3 wide, 2 high: a non-square image exposes swapped x and y.
const isp::RawImage image(3, 2, Pixels{10, 11, 12, 20, 21, 22});

TEST(RawImage, KnowsItsSize) {
  EXPECT_EQ(image.width(), 3);
  EXPECT_EQ(image.height(), 2);
}

TEST(RawImage, FindsPixels) {
  EXPECT_EQ(image.at(0, 0), 10);
  EXPECT_EQ(image.at(2, 0), 12);
  EXPECT_EQ(image.at(0, 1), 20);
  EXPECT_EQ(image.at(2, 1), 22);
}

TEST(RawImage, GivesAccessToAllPixels) {
  EXPECT_EQ(image.pixels(), (Pixels{10, 11, 12, 20, 21, 22}));
}

TEST(RawImage, RejectsPositionsOutside) {
  EXPECT_THROW(image.at(3, 0), std::out_of_range);
  EXPECT_THROW(image.at(0, 2), std::out_of_range);
  EXPECT_THROW(image.at(-1, 1), std::out_of_range);
  EXPECT_THROW(image.at(0, -1), std::out_of_range);
}

TEST(RawImage, RejectsSizesThatDoNotFit) {
  EXPECT_THROW(isp::RawImage(3, 2, Pixels(5)), std::invalid_argument);
  EXPECT_THROW(isp::RawImage(3, 2, Pixels(7)), std::invalid_argument);
  EXPECT_THROW(isp::RawImage(-3, -2, Pixels(6)), std::invalid_argument);
}
