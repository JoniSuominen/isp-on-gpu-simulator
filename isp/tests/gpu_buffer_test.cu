// Supplied for exercise 2.5. Do not edit: it defines the class you need to write.
#include "../src/gpu_buffer.hpp"

#include <cuda_runtime.h>
#include <cstddef>
#include <iostream>
#include <stdexcept>
#include <type_traits>

static_assert(!std::is_copy_constructible_v<GpuBuffer<int>>, "GpuBuffer must not be copyable");
static_assert(!std::is_copy_assignable_v<GpuBuffer<int>>, "GpuBuffer must not be copy-assignable");

int failures = 0;

void check(bool ok, const char* what) {
  std::cout << (ok ? "PASS  " : "FAIL  ") << what << '\n';
  if (!ok) ++failures;
}

int main() {
  std::size_t free_bytes = 0, total_bytes = 0;
  if (cudaMemGetInfo(&free_bytes, &total_bytes) != cudaSuccess) {
    std::cout << "FAIL  no usable CUDA GPU\n";
    return 1;
  }

  try {
    GpuBuffer<int> buffer(3);
    const int in[3] = {5, 6, 7};
    int out[3] = {};
    const bool copied = cudaMemcpy(buffer.data(), in, sizeof(in), cudaMemcpyHostToDevice) == cudaSuccess
                     && cudaMemcpy(out, buffer.data(), sizeof(out), cudaMemcpyDeviceToHost) == cudaSuccess;
    check(buffer.size() == 3, "size() is the number of values, not bytes");
    check(copied && out[0] == 5 && out[1] == 6 && out[2] == 7, "data() is usable GPU memory");
  } catch (const std::exception& error) {
    std::cout << error.what() << '\n';
    check(false, "allocates a small buffer");
  }

  bool threw = false;
  try { GpuBuffer<char> huge(total_bytes << 20); } catch (const std::runtime_error&) { threw = true; }
  check(threw, "an impossible size throws runtime_error");

  // Ask cudaMemGetInfo, not the allocator: some systems let leaks spill into CPU memory.
  const std::size_t chunk = std::size_t{64} << 20;
  bool fits = true;
  try {
    for (int i = 0; i < 16; ++i) GpuBuffer<char> buffer(chunk);  // 1 GB in total, 64 MB at a time
  } catch (const std::exception&) { fits = false; }
  std::size_t free_after = 0;
  cudaMemGetInfo(&free_after, &total_bytes);
  check(fits && free_after + 8 * chunk > free_bytes, "memory is freed when a buffer goes out of scope");

  std::cout << (failures == 0 ? "ALL PASS\n" : "NOT YET\n");
  return failures == 0 ? 0 : 1;
}
