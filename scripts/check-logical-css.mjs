// RTL safety: CSS in shipped packages uses logical properties only. Exits 1 on any physical property.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const PHYSICAL = [
  /\b(margin|padding|border)-(left|right)\b/,
  /\btext-align\s*:\s*(left|right)\b/,
  /\bfloat\s*:\s*(left|right)\b/,
  /(^|[\s;{])(left|right)\s*:\s*-?[\d.]+(px|rem|em|%)/,
  /\bborder-(top|bottom)-(left|right)-radius\b/,
];

function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === 'node_modules' || name === 'dist' || name === 'testing') continue;
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.(ts|css)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p);
  }
  return out;
}

const problems = [];
for (const pkg of readdirSync(join(root, 'packages'))) {
  for (const file of files(join(root, 'packages', pkg, 'src'))) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (PHYSICAL.some((re) => re.test(line)))
          problems.push(`${relative(root, file)}:${i + 1}: ${line.trim()}`);
      });
  }
}
if (problems.length > 0) {
  console.error(`Physical CSS properties (use logical ones):\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('logical css ok');
