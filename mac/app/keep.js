// 책을 Mac 폴더에 저절로 저장한다. 책마다 폴더 하나, 파일은 최근 8개와 그 앞 30일의 날마다 하나씩 남긴다.
// 지우는 것은 이 앱이 만든 이름의 파일뿐이다.
const fs = require('fs/promises'), path = require('path');
const safe = s => String(s).replace(/[\/\\:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 60) || '책';
const two = n => String(n).padStart(2, '0'), OURS = / (\d{4}-\d\d-\d\d) (\d\d\.\d\d\.\d\d)\.(?:makpan|harikomi)$/;

module.exports = ({ data, home }) => {
  const noteFile = path.join(data, 'backup.json'); let note = null, line = Promise.resolve();
  // 이름을 바꾸기 전에 만든 폴더가 있으면 그대로 이어서 쓴다
  const old = p => fs.access(p).then(() => p, () => '');
  const load = async () => { if (note) return note; try { note = JSON.parse(await fs.readFile(noteFile, 'utf8')); } catch {} if (!note || typeof note !== 'object') note = {}; note.dir = typeof note.dir === 'string' && note.dir ? note.dir : await old(path.join(home, '하리꼬미 백업')) || path.join(home, '막판 백업'); note.books = note.books && typeof note.books === 'object' ? note.books : {}; return note; };
  const store = async () => { await fs.writeFile(noteFile + '.tmp', JSON.stringify(note)); await fs.rename(noteFile + '.tmp', noteFile); };
  async function place(id, title) {
    const tail = ` ${id.slice(0, 6)}`, here = (await fs.readdir(note.dir, { withFileTypes: true }).catch(() => [])).find(d => d.isDirectory() && d.name.normalize('NFC').endsWith(tail));
    const dir = path.join(note.dir, here ? here.name : safe(title) + tail); await fs.mkdir(dir, { recursive: true }); return dir;
  }
  async function prune(dir, now) {
    const list = (await fs.readdir(dir)).map(n => [n, OURS.exec(n.normalize('NFC'))]).filter(q => q[1]).sort((a, b) => (a[1][1] + a[1][2] < b[1][1] + b[1][2] ? 1 : -1)), days = new Set(), old = new Date(now - 30 * 864e5).toISOString().slice(0, 10);
    for (const [i, [n, m]] of list.entries()) { const first = !days.has(m[1]); days.add(m[1]); if (i >= 8 && (!first || m[1] < old)) await fs.rm(path.join(dir, n)); }
  }
  return {
    async info() { await load(); return { dir: note.dir, books: note.books }; },
    async move(dir) { await load(); note.dir = dir; await store(); },
    write(id, title, bytes, now = Date.now()) {
      if (!/^[a-z0-9]{1,24}$/i.test(id) || !(bytes instanceof Uint8Array) || !bytes.length) return Promise.reject(new Error('bad'));
      return line = line.catch(() => {}).then(async () => {
        await load(); const dir = await place(id, title), d = new Date(now), name = `${safe(title)} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}.makpan`, to = path.join(dir, name);
        await fs.writeFile(to + '.tmp', bytes); await fs.rename(to + '.tmp', to); note.books[id] = now; await store(); await prune(dir, now).catch(e => console.error('prune', e.message)); return { at: now, path: to };
      });
    },
  };
};
