#include "gpu_buffer.hpp"

#include <gtest/gtest.h>

#include <cuda_runtime.h>
#include <cstddef>
#include <stdexcept>
#include <type_traits>

TEST(GpuBuffer, CannotBeCopied) {
  EXPECT_FALSE(std::is_copy_constructible_v<isp::GpuBuffer<int>>);
  EXPECT_FALSE(std::is_copy_assignable_v<isp::GpuBuffer<int>>);
}

TEST(GpuBuffer, HoldsData) {
  isp::GpuBuffer<int> buffer(3);
  EXPECT_EQ(buffer.size(), 3u);
  const int in[3] = {5, 6, 7};
  int out[3] = {};
  ASSERT_EQ(cudaMemcpy(buffer.data(), in, sizeof(in), cudaMemcpyHostToDevice), cudaSuccess);
  ASSERT_EQ(cudaMemcpy(out, buffer.data(), sizeof(out), cudaMemcpyDeviceToHost), cudaSuccess);
  EXPECT_EQ(out[0], 5);
  EXPECT_EQ(out[2], 7);
}

TEST(GpuBuffer, ThrowsWhenTooLarge) {
  std::size_t free_bytes = 0, total = 0;
  ASSERT_EQ(cudaMemGetInfo(&free_bytes, &total), cudaSuccess);
  EXPECT_THROW(isp::GpuBuffer<char>(total << 20), std::runtime_error);
}

TEST(GpuBuffer, FreesItsMemory) {
  const std::size_t chunk = std::size_t{64} << 20;
  std::size_t before = 0, after = 0, total = 0;
  { isp::GpuBuffer<char> warm_up(1); }
  ASSERT_EQ(cudaMemGetInfo(&before, &total), cudaSuccess);
  for (int i = 0; i < 16; ++i) isp::GpuBuffer<char> buffer(chunk);  // 1 GB in total
  ASSERT_EQ(cudaMemGetInfo(&after, &total), cudaSuccess);
  EXPECT_GT(after + 8 * chunk, before) << "1 GB was allocated and not freed";
}
