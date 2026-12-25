// Usage: node isp/check.mjs 1.3   (checks 1.1 through 1.3)
// It runs the program YOU compiled. It never compiles or edits your code.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { encode, makeScene, HEIGHT, WIDTH } from './tools/scene.mjs';
import { grayPng } from './tools/png.mjs';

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
  const result = spawnSync(path, args.map(String), { encoding: 'utf8', timeout: 10000 });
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

const exercises = {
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
};

const names = Object.keys(exercises);
const target = process.argv[2];
if (!names.includes(target)) {
  console.error(`Usage: node isp/check.mjs <exercise>   (${names.join(', ')})`);
  process.exit(2);
}
for (const name of names.slice(0, names.indexOf(target) + 1)) {
  try {
    const note = exercises[name]();
    console.log(`PASS  ${name}${note ? `  (${note})` : ''}`);
  } catch (error) {
    console.log(`FAIL  ${name}\n${error.message}`);
    process.exit(1);
  }
}
