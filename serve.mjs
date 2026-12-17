import {readFile} from 'node:fs/promises';
import {createCampusServer, readSettings} from './server.mjs';

if (process.argv.includes('--check-config')) {
  const env = Object.create(null);
  let input = '';
  for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
  for (const line of input.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const match = /^([A-Z_]+)=(\d+)$/.exec(line.trim());
    if (!match || match[1] in env) throw new Error('Expected one NAME=integer per line');
    env[match[1]] = match[2];
  }
  console.log(readSettings(env, {strict:true}).port);
  process.exit(0);
}
const settings = readSettings(process.env);
const {port} = settings;
const host = process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1';
const root = new URL('./dist', import.meta.url);
try {
  await readFile(new URL('./dist/index.html', import.meta.url));
} catch (cause) {
  throw new Error('无法读取 dist/index.html，请检查文件权限或先运行 npm run build。', {cause});
}

const app = createCampusServer({root, ...settings});
app.server.listen(port, host, () => {
  console.log(`http://127.0.0.1:${port} (listening on ${host})`);
});

function shutdown() {
  process.off('SIGINT', shutdown);
  process.off('SIGTERM', shutdown);
  return app.close();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
