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
