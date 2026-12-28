// 이 Mac에 깔린 글꼴 목록. 글꼴 폴더만 보고, 화면에는 이름과 번호만 넘긴다. 화면은 목록에 있는 번호로만 글꼴을 달라고 할 수 있다.
const fs = require('fs/promises'), path = require('path'), F = require('./fontfile.js');
const EXT = /\.(ttf|otf|ttc|otc)$/i, MAX = 200e6;

module.exports = ({ home, dirs = [path.join(home, 'Library/Fonts'), '/Library/Fonts', '/System/Library/Fonts', '/System/Library/AssetsV2'] }) => {
  const seen = new Map(); let ids = new Map(), busy = null; // seen: 파일마다 읽은 이름. 바뀌지 않은 파일은 다시 읽지 않는다
  async function walk(d, deep, out) {
    const l = await fs.readdir(d, { withFileTypes: true }).catch(() => []);
    for (const e of l) { const p = path.join(d, e.name); if (e.name[0] === '.') continue; let dir = e.isDirectory(), file = e.isFile(); if (e.isSymbolicLink()) { const s = await fs.stat(p).catch(() => null); file = !!s?.isFile(); dir = false; }
      if (dir && deep > 0 && (path.basename(d) !== 'AssetsV2' || /Font/.test(e.name))) await walk(p, deep - 1, out); else if (file && EXT.test(e.name)) out.push(p); }
    return out;
  }
  async function look(p) {
    const s = await fs.stat(p), sign = `${s.size}/${s.mtimeMs}`, had = seen.get(p); if (had?.sign === sign) return had.list; if (s.size > MAX) return [];
    const h = await fs.open(p, 'r'); try { const list = await F.info(async (off, len) => { const b = Buffer.alloc(Math.min(len, 4e6)), { bytesRead } = await h.read(b, 0, b.length, off); return b.subarray(0, bytesRead); }); seen.set(p, { sign, list }); return list; } finally { await h.close(); }
  }
  return {
    list() {
      return busy ||= (async () => {
        const files = []; for (const d of dirs) await walk(d, 4, files); const next = new Map(), out = [], had = new Set();
        for (let i = 0; i < files.length; i += 24) for (const [p, l] of await Promise.all(files.slice(i, i + 24).map(async p => [p, await look(p).catch(() => [])]))) for (const f of l) { const same = f.ps || `${f.family}/${f.style}`; if (had.has(same)) continue; had.add(same); const id = `f${next.size}`; next.set(id, { p, index: f.index }); out.push({ id, ...f }); }
        ids = next; return out;
      })().finally(() => { busy = null; });
    },
    async read(id) { const q = ids.get(id); if (!q) throw new Error('unknown'); const b = await fs.readFile(q.p); if (b.length > MAX) throw new Error('size'); return F.pull(b, q.index); },
  };
};
