#include "scene.hpp"
#include "white_balance_gpu.hpp"

#include <gtest/gtest.h>

#include <algorithm>
#include <cstdint>
#include <vector>

using Pixels = std::vector<std::uint16_t>;

TEST(WhiteBalanceGpu, PicksTheGainByPosition) {
  const isp::RawImage image(3, 3, Pixels(9, 100));
  EXPECT_EQ(isp::white_balance_gpu(image, 2, 3, 4, 1023).pixels(), (Pixels{200, 300, 200, 300, 400, 300, 200, 300, 200}));
}

TEST(WhiteBalanceGpu, RoundsToNearest) {
  const isp::RawImage image(2, 2, Pixels{1, 1, 1, 3});
  EXPECT_EQ(isp::white_balance_gpu(image, 1.5f, 1.25f, 0.5f, 1023).pixels(), (Pixels{2, 1, 1, 2}));
}

TEST(WhiteBalanceGpu, LimitsBrightPixels) {
  const isp::RawImage image(2, 1, Pixels{1000, 1023});
  EXPECT_EQ(isp::white_balance_gpu(image, 2, 1, 1, 1023).pixels(), (Pixels{1023, 1023}));
}

// A clipped white pixel is 1023 - 64 = 959 in every color. It has to stay equal, or white turns pink.
TEST(WhiteBalanceGpu, KeepsClippedWhiteNeutral) {
  const isp::RawImage image(2, 2, Pixels{959, 959, 959, 959});
  EXPECT_EQ(isp::white_balance_gpu(image, 1.8125f, 1, 1.4375f, 959).pixels(), (Pixels{959, 959, 959, 959}));
}

TEST(WhiteBalanceGpu, HandlesAnySize) {
  const Pixels scene = isp::make_scene();
  for (const auto [width, height] : {std::pair{10, 6}, {6, 10}, {8, 8}, {17, 1}, {1, 17}, {256, 192}}) {
    const Pixels in(scene.begin(), scene.begin() + width * height);
    const isp::RawImage out = isp::white_balance_gpu(isp::RawImage(width, height, in), 1.8125f, 1, 1.4375f, 1023);
    ASSERT_EQ(out.width(), width);
    ASSERT_EQ(out.height(), height);
    for (int y = 0; y < height; ++y) {
      for (int x = 0; x < width; ++x) {
        const double gain = x % 2 != y % 2 ? 1 : x % 2 == 0 ? 1.8125 : 1.4375;
        const int expected = std::min(1023, static_cast<int>(in[y * width + x] * gain + 0.5));
        ASSERT_EQ(out.at(x, y), expected) << width << " x " << height << " image, at x=" << x << ", y=" << y;
      }
    }
  }
}
