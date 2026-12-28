// 화면과 계산이 담긴 꾸러미(index.html, fonts.js)만 새로 받는다. 앱 껍데기는 그대로이므로 dmg를 다시 받지 않아도 된다.
// 1. latest.json의 버전이 더 높으면 바뀐 파일만 받고 sha256을 맞춰 본다. 2. 다음 실행이나 '적용'을 누를 때 새 꾸러미를 연다.
// 3. 새 꾸러미가 끝까지 켜지지 않으면 그 버전을 막고 앱에 들어 있던 꾸러미로 돌아간다.
const fs = require('fs/promises'), path = require('path'), { createHash } = require('crypto');
const NAMES = ['index.html', 'fonts.js'], MAX = 60e6;
const num = v => /^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null;
const newer = (a, b) => { const x = num(a), y = num(b); if (!x || !y) return !!x && !y; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const sha = b => createHash('sha256').update(b).digest('hex');

module.exports = ({ data, bundled, feed, shell, get }) => {
  const root = path.join(data, 'content'), own = require(path.join(bundled, 'content.json')).version, noteFile = path.join(root, 'state.json');
  let note = { version: '', files: {}, bad: [], tries: 0 }, used = own, busy = null;
  const keep = () => fs.mkdir(root, { recursive: true }).then(() => fs.writeFile(noteFile + '.tmp', JSON.stringify(note))).then(() => fs.rename(noteFile + '.tmp', noteFile));
  const good = async (dir, files) => { try { for (const n of NAMES) if (sha(await fs.readFile(path.join(dir, n))) !== files[n]) return false; return true; } catch { return false; } };
  const read = async () => { try { const n = JSON.parse(await fs.readFile(noteFile, 'utf8')); if (n && typeof n === 'object') note = { version: num(n.version) ? n.version : '', files: n.files || {}, bad: Array.isArray(n.bad) ? n.bad : [], tries: +n.tries || 0 }; } catch {} };
  const block = async v => { if (!note.bad.includes(v)) note.bad.push(v); note.version = ''; note.tries = 0; await keep(); };
  return {
    get used() { return used; },
    /* 열 파일을 고른다 */
    async pick() {
      await read(); used = own;
      if (note.version && newer(note.version, own) && !note.bad.includes(note.version)) {
        const dir = path.join(root, note.version);
        if (note.tries >= 2) await block(note.version);
        else if (await good(dir, note.files)) { note.tries++; await keep(); used = note.version; return path.join(dir, 'index.html'); }
      }
      return path.join(bundled, 'index.html');
    },
    async worked() { if (used !== own && note.tries) { note.tries = 0; await keep(); } for (const d of await fs.readdir(root).catch(() => [])) if (num(d) && d !== used && d !== note.version) await fs.rm(path.join(root, d), { recursive: true, force: true }); },
    /* 켜지지 않은 꾸러미를 막는다. 앱에 들어 있던 것이면 할 일이 없다 */
    async failed() { if (used === own) return false; await block(used); return true; },
    /* 돌려주는 값: { state: 'none' | 'ready' | 'shell', version, notes } */
    check() {
      return busy ||= (async () => {
        const m = JSON.parse((await get(`${feed}latest.json?t=${Date.now()}`, 1e5)).toString('utf8')), v = m.version;
        if (!num(v) || !newer(v, used) || note.bad.includes(v)) return { state: 'none' };
        const notes = String(m.notes || '').slice(0, 300);
        if (num(m.shell) && newer(m.shell, shell)) return { state: 'shell', version: v, notes };
        const dir = path.join(root, v); if (note.version === v && await good(dir, m.files)) return { state: 'ready', version: v, notes };
        const tmp = path.join(root, `tmp-${process.pid}`); await fs.rm(tmp, { recursive: true, force: true }); await fs.mkdir(tmp, { recursive: true });
        try {
          for (const n of NAMES) {
            if (!/^[0-9a-f]{64}$/.test(m.files?.[n])) throw new Error('manifest');
            let b = null; for (const d of [used === own ? bundled : path.join(root, used)]) { const x = await fs.readFile(path.join(d, n)).catch(() => null); if (x && sha(x) === m.files[n]) b = x; }
            b ||= await get(`${feed}dist/${n}?v=${v}`, MAX); if (sha(b) !== m.files[n]) throw new Error('sha256');
            await fs.writeFile(path.join(tmp, n), b);
          }
          await fs.rm(dir, { recursive: true, force: true }); await fs.rename(tmp, dir);
        } finally { await fs.rm(tmp, { recursive: true, force: true }); }
        note = { ...note, version: v, files: Object.fromEntries(NAMES.map(n => [n, m.files[n]])), tries: 0 }; await keep();
        return { state: 'ready', version: v, notes };
      })().finally(() => { busy = null; });
    },
  };
};
