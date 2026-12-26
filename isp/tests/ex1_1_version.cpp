#include "version.hpp"

#include <gtest/gtest.h>

TEST(Version, IsZeroPointOne) {
  EXPECT_EQ(isp::version(), "0.1");
}
