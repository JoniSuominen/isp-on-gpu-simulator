// Exercise 0.5: this program has a memory bug. Let the sanitizer find it.
#include <iostream>

int main() {
  const int count = 4;
  int* pixels = new int[count]{10, 20, 30, 40};

  int sum = 0;
  for (int i = 0; i <= count; ++i) sum += pixels[i];

  std::cout << sum << '\n';
  delete[] pixels;
}
