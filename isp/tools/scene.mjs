// Deterministic synthetic sensor data. Not a real capture or calibrated chart.
export const WIDTH = 256;
export const HEIGHT = 192;
export const BLACK = 64;
export const MAX = 1023;

// Linear RGB reflectances for a 4x3 grid of invented patches.
const patches = [
  [0.45, 0.20, 0.12], [0.75, 0.50, 0.38], [0.15, 0.25, 0.50], [0.15, 0.30, 0.10],
  [0.85, 0.35, 0.05], [0.08, 0.12, 0.60], [0.80, 0.70, 0.05], [0.65, 0.08, 0.10],
  [0.05, 0.05, 0.05], [0.25, 0.25, 0.25], [0.55, 0.55, 0.55], [0.95, 0.95, 0.95],
];

export function encode(samples) {
  const bytes = Buffer.alloc(samples.length * 2);
  samples.forEach((value, i) => bytes.writeUInt16LE(value, i * 2));
  return bytes;
}

export function makeScene() {
  let seed = 1;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const samples = [];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const inGap = x % 64 < 4 || y % 64 < 4;
      const patch = inGap ? [0.02, 0.02, 0.02] : patches[Math.floor(y / 64) * 4 + Math.floor(x / 64)];
      const channel = (y % 2) + (x % 2); // RGGB: R=0, G=1, B=2
      const sensitivity = [0.55, 1, 0.7][channel];
      const r2 = ((x - WIDTH / 2) ** 2 + (y - HEIGHT / 2) ** 2) / ((WIDTH / 2) ** 2 + (HEIGHT / 2) ** 2);
      const signal = patch[channel] * sensitivity * (1 - 0.35 * r2) * (MAX - BLACK);
      const noise = (random() + random() - 1) * (3 + Math.sqrt(signal) * 0.5);
      samples.push(Math.min(MAX, Math.max(0, Math.round(BLACK + signal + noise))));
    }
  }
  return samples;
}
