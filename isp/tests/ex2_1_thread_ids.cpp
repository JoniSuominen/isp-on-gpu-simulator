#include "thread_ids.hpp"

#include <gtest/gtest.h>

#include <numeric>
#include <vector>

std::vector<int> count_to(int size) {
  std::vector<int> values(size);
  std::iota(values.begin(), values.end(), 0);
  return values;
}

TEST(ThreadIds, OneBlock) { EXPECT_EQ(isp::thread_ids(1, 4), count_to(4)); }
TEST(ThreadIds, TwoBlocksOfEight) { EXPECT_EQ(isp::thread_ids(2, 8), count_to(16)); }
TEST(ThreadIds, ManyBlocks) { EXPECT_EQ(isp::thread_ids(100, 32), count_to(3200)); }
