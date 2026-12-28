// 오늘의 그래픽: 힉스필드 API를 부르는 일은 모두 여기서 한다.
// 키는 운영체제 키체인으로 잠가 이 Mac에만 두고, 화면 코드에는 돌려주지 않는다. 요청은 사용자가 누를 때만 보낸다.
const fs = require('fs/promises'), path = require('path'), { randomUUID } = require('crypto');
const EP = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9.-]*){1,5}$/, bad = (code, more) => Object.assign(new Error(code), { code, more });

module.exports = ({ data, out, lock, fetch, base = 'https://api.higgsfield.ai', every = 2500, limit = 6 * 60e3 }) => {
  const keyFile = path.join(data, 'higgsfield.key'), jobFile = path.join(data, 'graphic-job.json'); let running = null;
  const put = async (f, b) => { await fs.writeFile(f + '.tmp', b, { mode: 0o600 }); await fs.rename(f + '.tmp', f); };
  const key = async () => { let b; try { b = await fs.readFile(keyFile); } catch { throw bad('nokey'); } try { return lock.decryptString(b); } catch { throw bad('nokey'); } };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function call(url, opt = {}) {
    const at = new URL(url, base); if (at.origin !== new URL(base).origin) throw bad('host');
    let r; try { r = await fetch(at.href, { ...opt, credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(60000), headers: { Authorization: 'Key ' + await key(), Accept: 'application/json', ...(opt.body ? { 'Content-Type': 'application/json' } : {}), ...opt.headers } }); } catch (e) { throw e.code === 'nokey' ? e : bad('net'); }
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
    if (!r.ok) { const d = typeof j?.detail === 'string' ? j.detail : typeof j?.message === 'string' ? j.message : ''; throw bad(r.status === 401 || r.status === 403 ? 'key' : r.status === 402 ? 'balance' : r.status === 429 ? 'busy' : r.status >= 500 ? 'server' : 'input', d.slice(0, 200)); }
    if (!j) throw bad('server'); return j;
  }
  const check = (ep, body) => { if (typeof ep !== 'string' || !EP.test(ep) || !body || typeof body !== 'object' || typeof body.prompt !== 'string' || JSON.stringify(body).length > 20000) throw bad('input'); };
  const send = j => call('/' + j.ep, { method: 'POST', body: JSON.stringify(j.body), headers: { 'Idempotency-Key': j.once } });
  async function finish(job) {
    const drop = () => fs.rm(jobFile, { force: true });
    if (!job.url) {
      let r; try { r = await send(job); } catch (e) { if (!['net', 'server'].includes(e.code)) { await drop(); throw e; } await wait(1500); try { r = await send(job); } catch (x) { if (!['net', 'server'].includes(x.code)) await drop(); throw x; } } // 같은 번호로 다시 보내므로 두 번 청구되지 않는다
      if (typeof r.status_url !== 'string' && typeof r.request_id !== 'string') { await drop(); throw bad('server'); } job.url = r.status_url || `/requests/${encodeURIComponent(r.request_id)}/status`; await put(jobFile, JSON.stringify(job));
    }
    const end = Date.now() + limit; let r, miss = 0;
    for (;;) {
      try { r = await call(job.url); miss = 0; } catch (e) { if (!['net', 'server', 'busy'].includes(e.code)) { if (e.code === 'input') await drop(); throw e; } if (++miss > 8) throw e; r = {}; }
      if (r.status === 'completed') break; if (['failed', 'nsfw', 'canceled', 'cancelled'].includes(r.status)) { await drop(); throw bad(r.status === 'nsfw' ? 'nsfw' : 'failed'); }
      if (Date.now() > end) throw bad('slow'); await wait(every);
    }
    const src = r.images?.[0]?.url, u = src && new URL(src); if (!u || (u.protocol !== 'https:' && u.origin !== new URL(base).origin)) { await drop(); throw bad('server'); }
    let bytes, type; try { const p = await fetch(u.href, { credentials: 'omit', signal: AbortSignal.timeout(120000) }); if (!p.ok) throw 0; bytes = Buffer.from(await p.arrayBuffer()); } catch { throw bad('net'); } // 결과는 이레 동안 남아 있으니 다음에 이어 받는다
    if (bytes.length > 80e6) throw bad('server'); type = bytes[0] === 0x89 ? 'png' : bytes[0] === 0xff ? 'jpg' : bytes.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : ''; if (!type) { await drop(); throw bad('server'); }
    await fs.mkdir(out, { recursive: true }); const d = new Date(), z = n => String(n).padStart(2, '0'), file = path.join(out, `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}.${type}`);
    await fs.writeFile(file, bytes); await drop(); return { bytes, type, file, note: job.note };
  }
  const one = f => { if (running) return Promise.reject(bad('twice')); return running = f().finally(() => { running = null; }); };
  // 오류는 코드로만 돌려준다. 키나 요청 머리말은 어디에도 적지 않는다
  const plain = f => async (...a) => { try { return { ok: true, value: await f(...a) }; } catch (e) { return { ok: false, code: e.code || 'server', more: e.more || '' }; } };
  return {
    state: plain(async () => ({ key: await key().then(() => true, () => false), pending: await fs.access(jobFile).then(() => true, () => false), out })),
    setKey: plain(async (id, secret) => { id = String(id).trim(); secret = String(secret).trim(); if (!/^[\x21-\x39\x3b-\x7e]{4,300}$/.test(id) || !/^[\x21-\x7e]{4,600}$/.test(secret)) throw bad('input'); if (!lock.isEncryptionAvailable()) throw bad('lock'); await put(keyFile, lock.encryptString(`${id}:${secret}`)); }),
    clearKey: plain(async () => { await fs.rm(keyFile, { force: true }); }),
    estimate: plain(async (ep, body) => { check(ep, body); const r = await call('/estimate/' + ep, { method: 'POST', body: JSON.stringify(body) }), n = Number(r.usd); if (!Number.isFinite(n)) throw bad('server'); return n; }),
    run: plain((ep, body, note) => one(async () => { check(ep, body); await key(); const job = { ep, body, note: JSON.parse(JSON.stringify(note ?? null)), once: randomUUID() }; await put(jobFile, JSON.stringify(job)); return finish(job); })),
    resume: plain(() => one(async () => { let job; try { job = JSON.parse(await fs.readFile(jobFile, 'utf8')); } catch { throw bad('none'); } return finish(job); })),
  };
};
