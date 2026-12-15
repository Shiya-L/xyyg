import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const files = [
  'index.html', 'serve.mjs', 'server.mjs', 'package.json', 'package-lock.json',
  'deploy/xyyg.service', 'deploy/xyyg.conf', 'deploy/xyyg.env.example',
  'deploy/release.sh', 'deploy/README.md'
];
await mkdir('output', {recursive:true});
const staging = await mkdtemp(join('output', 'release-'));
const archive = 'output/xyyg-server.tar.gz';
try {
  await mkdir(join(staging, 'deploy'));
  const checksums = [];
  for (const file of files) {
    let data = await readFile(file);
    if (file.startsWith('deploy/')) {
      data = Buffer.from(data.toString('utf8').replaceAll('\r\n', '\n'));
    }
    await writeFile(join(staging, file), data);
    checksums.push(createHash('sha256').update(data).digest('hex') + '  ' + file);
  }
  await writeFile(join(staging, 'SHA256SUMS'), checksums.join('\n') + '\n');
  const temp = join(staging, 'bundle.tar.gz');
  execFileSync('tar', ['-czf', temp, '-C', staging, ...files, 'SHA256SUMS']);
  await rename(temp, archive);
  console.log(archive, createHash('sha256').update(await readFile(archive)).digest('hex'));
} finally {
  await rm(staging, {recursive:true, force:true});
}
