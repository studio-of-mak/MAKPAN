// 설치 파일에 따로 담아 준 견본. 저장소에는 견본이 없고, 담지 않고 만든 앱에서는 빈 목록을 돌려준다.
// 처음 켤 때 자료 폴더에 옮겨 두므로, 나중에 견본이 없는 설치 파일로 바꿔도 남는다.
const fs = require('fs/promises'), path = require('path'), LIST = 'swatches.json', NAME = /^[\w.-]{1,80}\.ai$/;
module.exports = ({ from, data }) => {
  const dir = path.join(data, 'swatches'), read = async d => { const { libs } = JSON.parse(await fs.readFile(path.join(d, LIST), 'utf8')); if (!Array.isArray(libs)) throw new Error('libs'); return libs.filter(l => typeof l?.name === 'string' && Array.isArray(l.chips) && l.chips.length && NAME.test(l.file)); };
  let ready = null;
  const seed = () => ready ||= (async () => {
    const libs = await read(from).catch(() => null); if (!libs) return; await fs.mkdir(dir, { recursive: true });
    for (const n of [...libs.map(l => l.file), LIST]) { const b = await fs.readFile(path.join(from, n)), was = await fs.readFile(path.join(dir, n)).catch(() => null); if (was && was.equals(b)) continue; await fs.writeFile(path.join(dir, n + '.tmp'), b); await fs.rename(path.join(dir, n + '.tmp'), path.join(dir, n)); } // 목록은 원본을 모두 옮긴 뒤에
  })().catch(e => console.error('swatches', e.message));
  const list = async () => { await seed(); return read(dir).catch(() => read(from)).catch(() => []); };
  return { list, async file(name) { const l = (await list()).find(q => q.file === name); if (!l) return null; return fs.readFile(path.join(dir, l.file)).catch(() => fs.readFile(path.join(from, l.file))); } };
};
