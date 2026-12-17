import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {dirname, join, relative} from 'node:path';

async function listFiles(dir) {
  const entries = await readdir(dir, {withFileTypes: true});
  const out = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...await listFiles(p));
    else out.push(p.replace(/\\/g, '/'));
  }
  return out.sort();
}

const baseFiles = [
  'serve.mjs', 'server.mjs', 'package.json', 'package-lock.json',
  'deploy/xyyg.service', 'deploy/xyyg.conf', 'deploy/xyyg.env.example',
  'deploy/release.sh', 'deploy/README.md'
];
const distFiles = await listFiles('dist');
const files = [...distFiles, ...baseFiles];

await mkdir('output', {recursive: true});
const staging = await mkdtemp(join('output', 'release-'));
const archive = 'output/xyyg-server.tar.gz';
try {
  const checksums = [];
  for (const file of files) {
    let data = await readFile(file);
    if (file.startsWith('deploy/')) {
      data = Buffer.from(data.toString('utf8').replaceAll('\r\n', '\n'));
    }
    const dest = join(staging, file);
    await mkdir(dirname(dest), {recursive: true});
    await writeFile(dest, data);
    checksums.push(createHash('sha256').update(data).digest('hex') + '  ' + file);
  }
  await writeFile(join(staging, 'SHA256SUMS'), checksums.join('\n') + '\n');
  const temp = join(staging, 'bundle.tar.gz');
  execFileSync('tar', ['-czf', temp, '-C', staging, 'dist', ...baseFiles, 'SHA256SUMS']);
  await rename(temp, archive);
  console.log(archive, createHash('sha256').update(await readFile(archive)).digest('hex'));
} finally {
  await rm(staging, {recursive: true, force: true});
}
