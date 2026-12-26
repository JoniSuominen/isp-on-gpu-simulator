#include "raw_file.hpp"

#include <gtest/gtest.h>

#include <cstdint>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>

// Writes bytes to a temporary file and returns its path.
std::string file_with(const std::vector<int>& bytes) {
  const std::string path = testing::TempDir() + "isp_" + testing::UnitTest::GetInstance()->current_test_info()->name() + ".raw";
  std::ofstream file(path, std::ios::binary);
  for (int byte : bytes) file.put(static_cast<char>(byte));
  return path;
}

TEST(LoadRaw, ReadsLittleEndianPixels) {
  const isp::RawImage image = isp::load_raw(file_with({1, 0, 0, 1, 255, 3, 254, 255}), 2, 2);
  EXPECT_EQ(image.pixels(), (std::vector<std::uint16_t>{1, 256, 1023, 65534}));
}

TEST(LoadRaw, UsesBinaryMode) {
  // Windows text mode corrupts these bytes.
  const isp::RawImage image = isp::load_raw(file_with({26, 0, 13, 10}), 2, 1);
  EXPECT_EQ(image.pixels(), (std::vector<std::uint16_t>{26, 2573}));
}

TEST(LoadRaw, RejectsMissingFile) {
  EXPECT_THROW(isp::load_raw("no/such/file.raw", 2, 2), std::runtime_error);
}

TEST(LoadRaw, RejectsWrongFileSize) {
  const std::string path = file_with({1, 0, 2, 0, 3, 0, 4});  // one byte short of 4 pixels
  EXPECT_THROW(isp::load_raw(path, 2, 2), std::runtime_error);
  EXPECT_THROW(isp::load_raw(path, 3, 1), std::runtime_error);  // one byte too many
}
