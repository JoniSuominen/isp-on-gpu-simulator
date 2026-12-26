// Usage: node isp/check.mjs 1.3   (checks 1.1 through 1.3; 2.3 checks 2.1 through 2.3)
// It runs the program YOU compiled. It never edits your code or builds it for you.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { encode, halfSizeColor, makeScene, BLACK, HEIGHT, WIDTH } from './tools/scene.mjs';
import { grayPng, rgbPng } from './tools/png.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const build = join(root, 'build');
const data = join(root, 'data');
const suffix = process.platform === 'win32' ? '.exe' : '';
const show = path => relative(process.cwd(), path);

mkdirSync(build, { recursive: true });
mkdirSync(data, { recursive: true });
const scene = makeScene();
const scenePath = join(data, 'scene.raw');
writeFileSync(scenePath, encode(scene));

// 5 wide, 3 high. Includes bytes that Windows text mode corrupts, and values above 10 bits.
const tiny = [26, 3338, 2, 3, 4, 100, 101, 102, 103, 104, 512, 1022, 1023, 1024, 65535];
const tinyPath = join(data, 'tiny.raw');
writeFileSync(tinyPath, encode(tiny));
const shortPath = join(data, 'short.raw');
writeFileSync(shortPath, encode(tiny).subarray(0, 29));

function run(program, args) {
  const path = join(build, program + suffix);
  if (!existsSync(path)) throw new Error(`${show(path)} does not exist. Compile it first.`);
  const result = spawnSync(path, args.map(String), { encoding: 'utf8', timeout: 60000 });
  if (result.error) throw new Error(`could not run ${show(path)}: ${result.error.message}`);
  return { ...result, stdout: result.stdout.replaceAll('\r\n', '\n').trimEnd() };
}

const command = args => `isp ${args.map(a => (existsSync(String(a)) ? show(String(a)) : a)).join(' ')}`;

function expectOutput(args, expected) {
  const { status, signal, stdout } = run('isp', args);
  if (status !== 0) throw new Error(`${command(args)}\n  expected exit code 0, got ${signal ?? status}`);
  if (stdout !== expected) throw new Error(`${command(args)}\n  expected: ${JSON.stringify(expected)}\n  got:      ${JSON.stringify(stdout)}`);
}

function expectError(args, why) {
  const { status, signal, stderr } = run('isp', args);
  if (status !== 1) throw new Error(`${command(args)}\n  ${why}: expected exit code 1, got ${signal ?? status}`);
  if (!stderr.trim()) throw new Error(`${command(args)}\n  ${why}: print a message to std::cerr`);
}

function info(path, samples, width, height) {
  const min = samples.reduce((a, b) => Math.min(a, b));
  const max = samples.reduce((a, b) => Math.max(a, b));
  expectOutput(['info', path, width, height], `samples: ${samples.length}\nmin: ${min}\nmax: ${max}`);
}

function view(path, samples, width, height) {
  const out = join(build, 'view.pgm');
  rmSync(out, { force: true });
  const args = ['view', path, width, height, out];
  const { status, signal } = run('isp', args);
  if (status !== 0) throw new Error(`${command(args)}\n  expected exit code 0, got ${signal ?? status}`);
  if (!existsSync(out)) throw new Error(`${command(args)}\n  did not create ${show(out)}`);
  const actual = readFileSync(out);
  const header = Buffer.from(`P5\n${width} ${height}\n255\n`);
  if (!actual.subarray(0, header.length).equals(header)) {
    throw new Error(`wrong PGM header\n  expected: ${JSON.stringify(header.toString())}\n  got:      ${JSON.stringify(actual.subarray(0, header.length).toString('latin1'))}`);
  }
  const pixels = actual.subarray(header.length);
  if (pixels.length !== samples.length) throw new Error(`expected ${samples.length} pixel bytes after the header, got ${pixels.length}`);
  samples.forEach((value, i) => {
    const expected = Math.min(255, Math.floor((value * 255) / 1023));
    if (pixels[i] !== expected) {
      throw new Error(`pixel (${i % width}, ${Math.floor(i / width)}), raw ${value}: expected ${expected}, got ${pixels[i]}`);
    }
  });
  return pixels;
}

// Runs a command that writes a raw file, then compares every pixel.
function rawOutput(name, path, width, height, options, expected) {
  const out = join(build, `check-${name}.raw`);
  rmSync(out, { force: true });
  const args = [name, path, width, height, ...options, out];
  const { status, signal, stderr } = run('isp', args);
  if (status !== 0) throw new Error(`${command(args)}\n  expected exit code 0, got ${signal ?? status}\n  ${stderr.trim()}`);
  if (!existsSync(out)) throw new Error(`${command(args)}\n  did not create ${show(out)}`);
  const bytes = readFileSync(out);
  if (bytes.length !== expected.length * 2) throw new Error(`${command(args)}\n  expected ${expected.length * 2} bytes, got ${bytes.length}`);
  expected.forEach((value, i) => {
    const got = bytes.readUInt16LE(i * 2);
    if (got !== value) throw new Error(`${command(args)}\n  pixel (${i % width}, ${Math.floor(i / width)}): expected ${value}, got ${got}`);
  });
  return out;
}

const subtract = (samples, level) => samples.map(value => Math.max(0, value - level));
function black(name) {
  rawOutput(name, tinyPath, 5, 3, [0], tiny);
  rawOutput(name, tinyPath, 5, 3, [100], subtract(tiny, 100));
  return rawOutput(name, scenePath, WIDTH, HEIGHT, [BLACK], subtract(scene, BLACK));
}

const gains = [1.8125, 1, 1.4375]; // exact in float, so every correct program agrees
const balance = (samples, width, [r, g, b]) => samples.map((value, i) => {
  const color = (i % width) % 2 + Math.floor(i / width) % 2;
  return Math.min(1023, Math.floor(value * [r, g, b][color] + 0.5));
});

const gcc = (args, input) => spawnSync('g++', args, { encoding: 'utf8', input, timeout: 60000 });
const built = name => {
  const path = join(build, name);
  if (!existsSync(path)) throw new Error(`${show(path)} does not exist yet.`);
  return readFileSync(path);
};

// Finds the failing step by running g++, so the answers are not written here.
function failingStep(file) {
  const path = join(root, 'lab', file);
  if (gcc(['-std=c++20', '-E', path]).status !== 0) return 'preprocessor';
  if (gcc(['-std=c++20', '-fsyntax-only', path]).status !== 0) return 'compiler';
  return 'linker';
}

const exercises = {
  '0.1': () => {
    if (spawnSync('git', ['--version']).status !== 0) throw new Error('git not found. See Setup in Part 0.');
    if (gcc(['--version']).status !== 0) throw new Error('g++ not found. See Setup in Part 0.');
    const code = '#include <span>\nint main() { std::span<int> empty; return static_cast<int>(empty.size()); }\n';
    const result = gcc(['-std=c++20', '-x', 'c++', '-fsyntax-only', '-'], code);
    if (result.status !== 0) throw new Error(`g++ can't compile C++20. Install a newer one.\n${result.stderr}`);
    if (root.startsWith('/mnt/')) return 'this folder is on the Windows disk, which is slow from WSL; clone into your Linux home instead';
  },
  '0.2': () => {
    const preprocessed = built('gain.ii').toString();
    if (!/^# \d/m.test(preprocessed) || !preprocessed.includes('apply_gain')) throw new Error('gain.ii is not preprocessed output of gain.cpp. Use g++ -E.');
    if (preprocessed.includes('#include')) throw new Error('gain.ii still contains #include. Use g++ -E.');
    const assembly = built('gain.s').toString();
    if (!/^_*Z10apply_gainii:/m.test(assembly)) throw new Error('gain.s has no assembly for apply_gain. Use g++ -S.');
    const magic = built('gain.o').readUInt32BE(0);
    if (magic !== 0x7f454c46 && magic !== 0xcffaedfe) throw new Error('gain.o is not an object file. Use g++ -c.');
  },
  '0.3': () => {
    built('main.o');
    const { status, stdout } = run('lab', []);
    if (status !== 0 || stdout !== '300') throw new Error(`lab\n  expected: 300\n  got:      ${stdout}`);
  },
  '0.4': () => {
    const text = built('answers.txt').toString().toLowerCase();
    const wrong = ['a', 'b', 'c'].filter(letter =>
      text.match(new RegExp(`^\\s*${letter}\\s*:\\s*(\\w+)`, 'm'))?.[1] !== failingStep(`broken_${letter}.cpp`));
    if (wrong.length) throw new Error(`not right yet: ${wrong.join(', ')}. Run the steps one at a time and see which one stops.`);
  },
  '0.5': () => {
    if (!built('sum').includes('__asan_')) throw new Error('isp/build/sum was built without -fsanitize=address.');
    const { status, stdout, stderr } = run('sum', []);
    if (stderr.includes('AddressSanitizer')) throw new Error(`the sanitizer still finds a bug:\n${stderr.split('\n').slice(0, 12).join('\n')}`);
    if (status !== 0 || stdout !== '100') throw new Error(`sum\n  expected: 100\n  got:      ${stdout}`);
  },
  '1.1': () => expectOutput([], 'isp 0.1'),
  '1.2': () => {
    info(tinyPath, tiny, 5, 3);
    info(scenePath, scene, WIDTH, HEIGHT);
    expectError(['info', join(data, 'missing.raw'), 5, 3], 'missing file');
    expectError(['info', shortPath, 5, 3], 'file is one byte short');
    expectError(['info', tinyPath, 4, 3], 'file is larger than width x height');
  },
  '1.3': () => {
    for (const [x, y] of [[0, 0], [4, 0], [0, 1], [3, 2], [4, 2]]) {
      expectOutput(['pixel', tinyPath, 5, 3, x, y], String(tiny[y * 5 + x]));
    }
    for (const [x, y] of [[5, 0], [0, 3], [-1, 1], [0, -1]]) {
      expectError(['pixel', tinyPath, 5, 3, x, y], 'pixel outside the image');
    }
  },
  '1.4': () => {
    view(tinyPath, tiny, 5, 3);
    const png = join(build, 'view.png');
    writeFileSync(png, grayPng(WIDTH, HEIGHT, view(scenePath, scene, WIDTH, HEIGHT)));
    return `open ${show(png)} to see your image`;
  },
  '1.5': () => {
    const { status, signal, stdout } = run('raw_image_test', []);
    if (status !== 0) throw new Error(`raw_image_test exited with ${signal ?? status}\n${stdout}`);
  },
  '2.1': () => {
    const { status, signal, stdout } = run('ids', []);
    const expected = Array.from({ length: 16 }, (_, i) => i).join(' ');
    if (status !== 0) throw new Error(`ids: expected exit code 0, got ${signal ?? status}`);
    if (stdout.trim() !== expected) throw new Error(`ids\n  expected: ${expected}\n  got:      ${stdout.trim()}`);
  },
  '2.2': () => { black('black'); },
  '2.3': () => { black('black-gpu'); },
  '2.4': () => {
    rawOutput('wb-gpu', tinyPath, 5, 3, gains, balance(tiny, 5, gains));
    rawOutput('wb-gpu', tinyPath, 3, 5, [1, 2, 0.5], balance(tiny, 3, [1, 2, 0.5]));
    const corrected = black('black-gpu');
    const dark = subtract(scene, BLACK);
    const balanced = balance(dark, WIDTH, gains);
    rawOutput('wb-gpu', corrected, WIDTH, HEIGHT, gains, balanced);
    for (const [name, samples] of [['before', scene], ['after', balanced]]) {
      writeFileSync(join(build, `${name}.png`), rgbPng(WIDTH / 2, HEIGHT / 2, halfSizeColor(samples)));
    }
    return `open ${show(join(build, 'before.png'))} and after.png`;
  },
  '2.5': () => {
    const { status, signal, stdout } = run('gpu_buffer_test', []);
    if (status !== 0) throw new Error(`gpu_buffer_test exited with ${signal ?? status}\n${stdout}`);
  },
};

const names = Object.keys(exercises);
const target = process.argv[2];
if (!names.includes(target)) {
  console.error(`Usage: node isp/check.mjs <exercise>   (${names.join(', ')})`);
  process.exit(2);
}
const part = names.filter(name => name[0] === target[0]);
for (const name of part.slice(0, part.indexOf(target) + 1)) {
  try {
    const note = exercises[name]();
    console.log(`PASS  ${name}${note ? `  (${note})` : ''}`);
  } catch (error) {
    console.log(`FAIL  ${name}\n${error.message}`);
    process.exit(1);
  }
}
