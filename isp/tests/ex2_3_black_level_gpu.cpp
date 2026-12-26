// Your CPU version is the right answer here, so 2.2 has to pass first.
#include "black_level.hpp"
#include "black_level_gpu.hpp"
#include "scene.hpp"

#include <gtest/gtest.h>

#include <cstdint>
#include <vector>

void expect_same(const isp::RawImage& image, int level) {
  const isp::RawImage cpu = isp::black_level(image, level);
  const isp::RawImage gpu = isp::black_level_gpu(image, level);
  ASSERT_EQ(gpu.width(), cpu.width());
  ASSERT_EQ(gpu.height(), cpu.height());
  for (int y = 0; y < cpu.height(); ++y) {
    for (int x = 0; x < cpu.width(); ++x) ASSERT_EQ(gpu.at(x, y), cpu.at(x, y)) << "at x=" << x << ", y=" << y;
  }
}

// Sizes around common block sizes: the last block is often only partly used.
TEST(BlackLevelGpu, MatchesCpuForAwkwardSizes) {
  for (int count : {1, 7, 15, 64, 65, 255, 256, 257, 1000}) {
    SCOPED_TRACE(count);
    std::vector<std::uint16_t> pixels(count);
    for (int i = 0; i < count; ++i) pixels[i] = static_cast<std::uint16_t>(i * 37 % 1024);
    expect_same(isp::RawImage(count, 1, pixels), 64);
  }
}

TEST(BlackLevelGpu, MatchesCpuForTheScene) {
  expect_same(isp::RawImage(isp::scene_width, isp::scene_height, isp::make_scene()), 80);
}
