#pragma once

// Limits a value to the 10-bit range: below 0 becomes 0, above 1023 becomes 1023.
int clip(int value);
