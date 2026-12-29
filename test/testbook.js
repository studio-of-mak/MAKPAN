const B=require('../app/book.js'),A=require('assert');
// 2025, 2026년 실제 공휴일
const h25=['2025-01-01','2025-01-28','2025-01-29','2025-01-30','2025-03-01','2025-03-03','2025-05-01','2025-05-05','2025-05-06','2025-06-06','2025-08-15','2025-10-03','2025-10-05','2025-10-06','2025-10-07','2025-10-08','2025-10-09','2025-12-25'];
A.deepEqual([...B.holidays(2025)].sort(),h25);
for(const d of['2026-02-16','2026-02-17','2026-02-18','2026-03-02','2026-05-25','2026-08-17','2026-09-24','2026-09-25','2026-09-26','2026-10-05'])A(B.holidays(2026).has(d),d);
for(const d of['2027-02-06','2027-02-07','2027-02-08','2027-02-09','2027-08-16','2027-10-04','2027-10-11'])A(B.holidays(2027).has(d),d);
const b=B.exampleBook('2026-12-28');A.equal(B.layout(b).length,B.total(b));
const s=B.schedule(b);A.equal(s.at(-1).end,b.due);
s.forEach((x,i)=>{if(i<s.length-1){A(x.end<=s[i+1].end);A.equal(B.workDays(x.end,s[i+1].end),s[i+1].days)}A(B.works(x.end))});
b.stages[4].date=B.add(s[4].end,5);A(B.schedule(b)[4].tight);A(B.warnings(b,'2026-12-28').some(t=>/모자랍/.test(t)));
b.stages[4].date=B.add(s[4].end,-7);A(!B.schedule(b)[4].tight);A(B.schedule(b)[0].end<s[0].end);
A.equal(B.dday('2026-12-28','2027-03-31'),'93일 남음');A.equal(B.short('2027-03-31'),'3/31 (수)');
A.deepEqual(B.clean(JSON.parse(JSON.stringify(b))),{...b,parts:b.parts.map(p=>({...p,fold:false}))});
A.throws(()=>B.clean({}));const c=B.clean({title:5,parts:[{items:[{type:'constructor',pages:'x',id:'"><img>'}]},null]});A.equal(c.parts[0].items[0].type,'text');A(/^[a-z0-9]+$/.test(c.parts[0].items[0].id));
console.log('ok',B.total(b),s.map(x=>x.stage.name+' '+B.short(x.end)).join(', '));
// 쪽 배열
{const b=B.newBook('t',148,210),[f,t]=[b.parts[0].items,b.parts[1].items],n=B.natural(b);A.equal(n.length,15);A.deepEqual(B.planSeq(b),n);
B.setPlan(b,B.move(n,[4,5],0));A.deepEqual(B.planSeq(b).slice(0,3),[n[4],n[5],n[0]]);A.deepEqual(B.move(['a','b','c','d'],[1],4),['a','c','d','b']);A.deepEqual(B.move(['a','b','c','d'],[0,3],2),['b','a','d','c']);
t[1].pages=9;A.equal(B.planSeq(b).length,16);A.equal(B.planSeq(b)[14],t[1].id+':8');t[1].pages=8;
const s=B.planSeq(b),q=s.indexOf(t[1].id+':3');t[1].pm={5:b.masters[1].id};A(B.growPlan(b,q));A.equal(t[1].pages,9);A.equal(B.planSeq(b)[q+1],t[1].id+':4');A.equal(t[1].pm[6],b.masters[1].id);A.equal(new Set(B.planSeq(b)).size,16);
B.removePlan(b,[q]);A.equal(t[1].pages,8);A.equal(t[1].pm[5],b.masters[1].id);A.deepEqual(B.planSeq(b),s);
A(b.flow.plan);B.setPlan(b,B.move(B.planSeq(b),[0,1],6));B.setPlan(b,B.natural(b));A.equal(b.flow.plan,null);
let [o,k]=B.toOdd(n,n.map(x=>B.owner(b,x)));A.equal(k,0);[o,k]=B.toOdd([0,...n],[null,...n.map(x=>B.owner(b,x))]);A.equal(k,1);A.equal(o.indexOf(t[0].id+':0')%2,0);
A.deepEqual(B.reconcile([3,0,1,2],[1,2,3,4],[2]),[3,4,0,1]);A.deepEqual(B.reconcile(null,[1,2,3],[2]),[1,3]);
b.folio={from:5,start:1,before:'roman'};A.deepEqual([1,4,5,6].map(p=>B.folio(b,p)),['i','iv','1','2']);
B.resize(b,188,257);A.equal(b.w,188);A(b.masters[0].R[0].w>111);console.log('배열 ok')}
// 타임라인: 끈 막대만 움직이고 나머지는 보이던 자리에 남는다
{const at=b=>B.schedule(b).map(o=>[o.stage.name,o.start,o.end].join()),mk=()=>B.exampleBook('2026-12-28');
for(const k of[0,1,3,6,7,8])for(const[da,dz]of[[3,3],[-9,-9],[-2,0],[0,4],[40,40]]){const b=mk(),was=B.schedule(b),old=at(b),o=was[k];const a=B.add(o.start,da),z=B.add(o.end,dz);if(a>z)continue;B.place(b,o.stage,a,z,false);
 const now=at(b);A.equal(now[k],[o.stage.name,a,z].join());now.forEach((x,i)=>i!==k&&A.equal(x,old[i],k+' '+da+' '+i));A.deepEqual(at(B.clean(JSON.parse(JSON.stringify(b)))),now)}
const b=mk(),was=B.schedule(b);B.place(b,b.stages[4],B.add(was[4].start,5),B.add(was[4].end,5),true);B.schedule(b).forEach((o,i)=>{const d=i<=4?5:0;A.equal(o.start,B.add(was[i].start,d));A.equal(o.end,B.add(was[i].end,d))});
B.autoDates(b.stages);A.deepEqual(at(b).at(-1),[was.at(-1).stage.name,was.at(-1).start,was.at(-1).end].join());
const c=mk(),o0=at(c),t=B.addStage(c,'새',B.add(B.schedule(c)[3].end,1),B.add(B.schedule(c)[3].end,2));A(c.stages.includes(t)&&c.stages.at(-1)!==t);A.deepEqual(at(c).filter(x=>!x.startsWith('새,')),o0);
B.setStep(t,3);A(!t.done);B.setStep(t,4);A(t.done);t.color='blue';const j=B.clean(JSON.parse(JSON.stringify(c)));A.equal(j.stages.find(x=>x.name==='새').color,'blue');
const old=JSON.parse(JSON.stringify(mk()));old.stages.forEach((x,i)=>{delete x.start;delete x.step;delete x.color;x.done=i===0;x.color='<b>'});const m=B.clean(old);A.equal(m.stages[0].step,4);A.equal(m.stages[1].step,0);A.equal(m.stages[0].color,'');A.deepEqual(at(m),at(mk()));console.log('타임라인 ok')}

/* ---------- 가공과 삽지 ---------- */
{
  const K = require('../app/book.js'), as = require('assert'), b = K.newBook('t', 148, 210), it = b.parts[1].items[1], kind = b.kinds[0].id, mark = k => ({ id: K.id(), t: `${it.id}:${k}`, kind, note: '', done: false });
  b.marks = [mark(0), mark(3), mark(7)]; b.inserts = [K.insert({ t: `${it.id}:3` })];
  const at = k => K.planSeq(b).indexOf(`${it.id}:${k}`);
  K.growPlan(b, at(1)); as.deepEqual(b.marks.map(m => m.t.split(':')[1]), ['0', '4', '8']); as.equal(b.inserts[0].t, `${it.id}:4`);
  K.removePlan(b, [at(4)]); as.deepEqual(b.marks.map(m => m.t.split(':')[1]), ['0', '7']); as.equal(b.inserts[0].t, `${it.id}:3`); // 사라진 쪽의 삽지는 앞쪽에 남는다
  const c = K.clean(JSON.parse(JSON.stringify({ ...b, marks: [...b.marks, { t: 'cover:front', kind }, { t: 'x y', kind }, { t: 3, kind: 'nope' }] })));
  as.equal(c.marks.length, 3); as.equal(c.inserts.length, 1); as.equal(K.clean({ ...b, kinds: undefined }).kinds.length, 12); as.equal(K.clean({ ...b, kinds: [], marks: [] }).kinds.length, 0);
  { const q = K.clean(JSON.parse(JSON.stringify({ ...b, inserts: [K.insert({ x: 12.5, y: 0 }), { name: '옛 삽지', w: 100, h: 148 }, { name: 'x', x: '9', y: 1e9 }] }))).inserts; as.deepEqual(q.map(i => [i.x, i.y]), [[12.5, 0], ['', ''], ['', 3000]]); } // 삽지 자리
  { const q = K.clean(JSON.parse(JSON.stringify({ ...b, inserts: [K.insert({ fa: 'phab12cd34', ba: 'phzz' }), { name: '옛 삽지' }, { fa: '../x', ba: 7 }] }))).inserts; as.deepEqual(q.map(i => [i.fa, i.ba]), [['phab12cd34', 'phzz'], ['', ''], ['', '']]); } // 삽지 앞뒤 그림
  const S = [[1, 16], [17, 32]], s = (h, f, n, q = S) => K.slip(h, f, n, 32, q);
  as.ok(s('tip', 2, 6).ok); as.equal(s('tip', 2, 7).near, 6); as.ok(s('between', 4, 16).ok); as.equal(s('between', 4, 10).near, 16); as.ok(s('center', 4, 8).ok); as.ok(s('center', 4, 24).ok); as.equal(s('center', 4, 16).near, 8); as.ok(!s('center', 2, 8).ok); as.ok(!s('between', 2, 16, null).ok);
  console.log('가공·삽지 ok');
}

/* ---------- 새 기본 조판 ---------- */
{
  const K = require('../app/book.js'), as = require('assert'), T = require('../app/type.js');
  const old = (name, w, h, more = {}) => { const k = Math.min(w / 148, h / 210), half = v => Math.round(v * 2) / 2, m = { t: half(20 * k), b: half(26 * k), i: half(20 * k), o: half(17 * k), c: 1, g: 5, ...more.m }; return { id: K.id(), name, auto: [], mirror: true, m, R: K.byMargins(m, w, h), L: [], font: 'nm', size: 10, lead: 17.5, track: -3, indent: 1, gap: 0, after: 0, hs: 100, left: 0, right: 0, styles: {}, align: 'justify', brk: 'char', folio: 'outer', head: 'none', fs: 8, fx: m.o, fy: half(13 * k), ...more, m }; };
  const set = (w, h) => [old('본문', w, h, { auto: ['front', 'text', 'back'] }), old('장 표제', w, h, { auto: ['title'], font: 'nmb', size: 20, lead: 32, indent: 0, align: 'left', brk: 'word', folio: 'none', m: { t: Math.round(h * .26 * 2) / 2 } }), old('빈 판', w, h, { auto: ['plate', 'image'], folio: 'none', R: [] })];
  const book = (w, h, f = () => {}) => { const b = K.newBook('t', w, h); b.masters = set(w, h); f(b); return K.clean(JSON.parse(JSON.stringify(b))).masters.map(m => m.v); };
  for (const [w, h] of [[148, 210], [128, 188], [210, 297], [152, 225]]) as.deepEqual(book(w, h), [2, 2, 2], `${w}x${h}`);
  as.deepEqual(book(148, 210, b => K.resize(b, 128, 188)), [2, 2, 2]);
  as.deepEqual(book(148, 210, b => { b.masters[0].size = 11; }), [1, 2, 2]); // 고친 마스터는 그대로
  as.deepEqual(book(148, 210, b => { b.masters[1].R[0].y += 5; }), [2, 1, 2]);
  as.deepEqual(book(148, 210, b => { b.parts[1].items[1].text = '내가 쓴 글'; }), [1, 1, 1]); // 제 글이 있는 책은 그대로
  for (const [, w, h] of K.SIZES) for (const t in K.LOOKS) for (const m of K.masters(w, h, t)) if (m.R[0]) { const g = T.grid(m, T.area(m, m.R[0])), used = ((g.rows - 1) * m.lead + m.size) * 25.4 / 72; if (m.auto.includes('text')) { as.ok(T.area(m, m.R[0]).h - used < .2 && T.area(m, m.R[0]).h >= used - 1e-6, `${w}x${h}`); as.ok(m.m.b > 0); } }
  const m = K.masters(148, 210)[0], G = T.grid(m, T.area(m, m.R[0])); as.ok(G.cols >= 32 && G.cols <= 35 && G.rows === 27, JSON.stringify(G)); console.log('기본 조판 ok', G);
}

/* ---------- 시작 템플릿 ---------- */
{
  const K = require('../app/book.js'), as = require('assert');
  for (const t in K.LOOKS) {
    const L = K.LOOKS[t], b = K.newBook('t', ...L.size, '', { binding: L.binding }, t), c = K.clean(JSON.parse(JSON.stringify(b)));
    as.equal(b.tpl, t); as.deepEqual(c.masters, b.masters); if (L.binding === 'saddle') as.equal(K.total(b) % 4, 0);
    const m = b.masters[0]; m.size = 20; m.fi = 'pink'; K.resetMaster(b, m); as.equal(m.size, L.text[0]); as.equal(m.fi, L.fi);
  }
  as.equal(K.clean({ ...K.newBook('t', 148, 210), tpl: 'constructor' }).tpl, 'book'); console.log('템플릿 ok');
}
