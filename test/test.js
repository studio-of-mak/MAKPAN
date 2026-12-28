const H=require('../app/impose.js'),L=require('pdf-lib'),fs=require('fs'),assert=require('assert');
const base={binding:'saddle',sheetPages:4,nest:4,direction:'ltr',bleed:3,spineGap:0,creep:0,paperW:450,paperH:320,gripper:0,turn:false,fill:false,cols:0,rows:0,duplex:true,arrange:'repeat',flip:'auto',cropMarks:true,foldMarks:true,regMarks:true,collate:true,label:true};
// physical check: build sheet of leaves from placed cells, search fold sequences
function leaves(sh){const [F,B]=sh.sides.map(s=>s.cells);return F.map(f=>{const cx=f.x+f.w/2,cy=f.y+f.h/2;const b=B.find(q=>Math.abs(q.x+q.w/2-(sh.W-cx))<.01&&Math.abs(q.y+q.h/2-cy)<.01);assert(b,'back registers');
 assert.equal(f.rot,b.rot);assert.notEqual(f.spine,b.spine);return{f,b,cx,cy}})}
function fold(sh){const ls=leaves(sh),xs=[...new Set(ls.map(l=>l.cx.toFixed(2)))].sort((a,b)=>a-b),ys=[...new Set(ls.map(l=>l.cy.toFixed(2)))].sort((a,b)=>a-b);
 let g=ys.map(y=>xs.map(x=>{const l=ls.find(l=>l.cx.toFixed(2)==x&&l.cy.toFixed(2)==y);return[{t:l.f.page,b:l.b.page,rot:l.f.rot,sp:l.f.spine}]}));
 const res=[];const rec=g=>{const R=g.length,C=g[0].length;const inv=(st,v)=>[...st].reverse().map(l=>({t:l.b,b:l.t,rot:v?180-l.rot:l.rot,sp:v?l.sp:(l.sp=='l'?'r':'l')}));if(R==1&&C==1){res.push(g[0][0],inv(g[0][0],false));return}
  for(const under of[0,1]){const j=(a,m)=>under?[...a,...m]:[...m,...a];
   if(C>1)rec(g.map(r=>r.slice(0,C/2).map((s,c)=>j(s,inv(r[C-1-c],false)))));
   if(R>1)rec(g.slice(0,R/2).map((r,i)=>r.map((s,c)=>j(s,inv(g[R-1-i][c],true)))));}};rec(g);
 return res.filter(s=>s.every(l=>l.rot==s[0].rot&&l.sp==s[0].sp)).map(s=>s.flatMap(l=>[l.t,l.b]))}
for(const dir of['ltr','rtl'])for(const S of[4,8,16,32,64,128,256]){const p=H.plan({...base,binding:'perfect',sheetPages:S,direction:dir,paperW:9000,paperH:9000,spineGap:3},S,148,210);
 const want=Array.from({length:S},(_,i)=>i+1).join();assert(fold(p.sheets[0]).some(s=>s.join()==want),dir+S);console.log('fold ok',dir,S)}
// saddle nesting: outer->inner, spreads must read continuous
for(const S of[4,8,16,32,64])for(const n of[16,32,36,48,76,100]){const p=H.plan({...base,sheetPages:S,paperW:3000,paperH:3000},n,148,210);let a=[],z=[];
 for(const sh of p.sheets){const S=sh.S,seqs=fold(sh);const s=seqs.find(s=>s.slice(0,S/2).every((v,i)=>v==a.length+i+1)&&s.slice(S/2).every((v,i)=>v==n-z.length-S/2+i+1));assert(s,'nest '+S+' '+n);a.push(...s.slice(0,S/2));z.unshift(...s.slice(S/2))}
 assert.equal([...a,...z].join(),Array.from({length:n},(_,i)=>i+1).join())}
console.log('saddle nesting ok');
let p=H.plan({...base,binding:'sewn',spineGap:0,nest:4},40,148,210);assert.equal(p.groups,3);assert.equal(p.blanks,0);assert.equal(p.sheets.length,10);
p=H.plan({...base,binding:'perfect',sheetPages:16,paperW:939,paperH:636,spineGap:3},40,210-0,297);console.log('A4 16p guk1',p.ok,p.need,p.sheets.map(s=>s.S));
p=H.plan({...base,binding:'perfect',sheetPages:4,turn:true,paperW:788,paperH:545,spineGap:3},8,148,210);
for(const s of p.sheets)for(const c of s.sides[0].cells){const m=s.sides[0].cells.find(q=>Math.abs(q.x+q.w/2-(s.W-c.x-c.w/2))<.01&&Math.abs(q.y-c.y)<.01);assert.equal(Math.ceil(c.page/2),Math.ceil(m.page/2));assert.notEqual(c.page,m.page)}
for(const arrange of['repeat','sequence','stack'])for(const turn of[false,true]){p=H.plan({...base,binding:'nup',arrange,turn},50,90,50);const s=new Set();
 for(const sh of p.sheets){const A=sh.sides[0].cells,B=(sh.sides[1]||sh.sides[0]).cells;for(const c of A){if(c.page)s.add(c.page);const m=B.find(q=>Math.abs(q.x+q.w/2-(sh.W-c.x-c.w/2))<.01&&Math.abs(q.y-c.y)<.01);assert(m);if(c.page%2==1)assert.equal(m.page,c.page+1)}B.forEach(c=>c.page&&s.add(c.page))}assert.equal(s.size,50);console.log('nup',arrange,turn,p.sheets.length,p.sheets[0].nx,p.sheets[0].ny)}
// auto settings
for(const [bd,pid,n,w,h] of [['saddle','sra3',16,148,210],['saddle','a4',16,148,210],['saddle','sra3',16,105,148],['saddle','guk1',20,148,210],['perfect','guk1',160,210,297],['perfect','sra3',100,128,182],['perfect','guk2',8,148,210],['sewn','sra3',64,128,182],['sewn','guk1',64,148,210],['nup','sra3',2,90,50],['nup','guk4',2,100,148],['saddle','a3',32,210,297],['perfect','a4',8,210,297]]){
 const P=H.PAPERS.find(q=>q.id==pid),r=H.auto({binding:bd,paperW:P.w,paperH:P.h,direction:'ltr',arrange:'repeat',flip:'auto',cols:0,rows:0,thick:.1},n,w,h),q=H.plan(r.o,n,w,h);
 console.log(bd,pid,n,w+'x'+h,'ok',q.ok,'S',r.o.sheetPages,'up',q.sheets[0].up,'turn',r.o.turn,'bleed',r.o.bleed,'nest',r.o.nest,'grip',r.o.gripper,'plates',q.plates,'blank',q.blanks)}
assert.deepEqual(H.scheme(16),{front:[[-5,-12,-9,-8],[4,13,16,1]],back:[[-7,-10,-11,-6],[2,15,14,3]]});
assert.deepEqual(H.scheme(8),{front:[[-5,-4],[8,1]],back:[[-3,-6],[2,7]]});console.log(H.scheme(32).front.join(' / '));
for(const bd of['perfect','sewn','saddle'])for(const n of[1,37,90,1001]){const o={...base,binding:bd,sheetPages:32,nest:1,paperW:3000,paperH:3000},p=H.plan(o,n,148,210),c={};for(const s of p.sheets)for(const d of s.sides)for(const q of d.cells)if(q.page)c[q.page]=(c[q.page]||0)+1;assert.equal(Object.keys(c).length,n);assert(Object.values(c).every(v=>v==1));assert(p.blanks<4);console.log(bd,n,p.sheets.length,p.sizes,'blank',p.blanks)}
for(const [bd,pid,n] of[['perfect','guk1',160],['saddle','guk1',36],['perfect','guk1',1200]]){const P=H.PAPERS.find(q=>q.id==pid);console.time('auto');const r=H.auto({binding:bd,paperW:P.w,paperH:P.h,direction:'ltr',thick:.1},n,148,210);console.timeEnd('auto');const q=H.plan(r.o,n,148,210);console.log(bd,pid,n,r.o.sheetPages,'up',q.sheets[0].up,'turn',r.o.turn,q.plates,q.sizes,q.blanks)}
for(const dir of['ltr','rtl'])for(const turn of[false,true]){const o={...base,binding:'cover',direction:dir,turn,paperW:1200,paperH:636,cover:{w:148,h:210,spine:8,flap:80,slots:{front:1,back:4,frontIn:2,backIn:3}}},p=H.plan(o,4,1,1);assert(p.ok);const A=p.sheets[0].sides[0].cells,B=(p.sheets[0].sides[1]||p.sheets[0].sides[0]).cells;
 for(const c of A){const m=B.find(q=>Math.abs(q.x+q.w/2-(p.sheets[0].W-c.x-c.w/2))<.01);assert(m);assert.equal(m.w,c.w);if(!/In/.test(c.slot))assert.equal(m.slot,c.slot+'In')}console.log('cover',dir,turn,A.map(c=>c.slot+'@'+c.x.toFixed(0)).join(' '),p.sheets[0].folds.v.map(v=>v.toFixed(0)).join())}
for(let n=1;n<10;n++)for(const w of['back','front','end','at']){const l=Array.from({length:n},(_,i)=>i+1),q=H.padList(l,w,3);assert.equal(q.length%4,0);assert.equal(q.filter(Boolean).join(),l.join());if(w=='back'&&n>1&&n%4){assert.equal(q.at(-1),n);assert.equal(q.at(-2),0)}if(w=='front'){assert.equal(q[0],1)}if(w=='at'&&n>3&&n%4)assert.equal(q[2],0)}
for(const S of[4,8]){const p=H.plan({...base,sheetPages:S,noPaper:true},16,148,210);assert(p.ok);console.log('nopaper',S,p.sheets[0].W,p.sheets[0].H,p.sheets[0].edge)}
for(const [W,Hh,flip,tu,ed] of[[450,320,'auto',false,'short'],[450,320,'long',true,'long'],[450,320,'short',false,'short']]){const s=H.plan({...base,paperW:W,paperH:Hh,flip},4,148,210).sheets[0];assert.equal(s.tumble,tu);assert.equal(s.edge,ed)}
{const s=H.plan({...base,fill:true,flip:'short'},4,148,210).sheets[0];assert(s.W<s.H);assert.equal(s.tumble,true);assert.equal(s.edge,'short')}
(async()=>{const srcB=await H.sample(L,16);fs.writeFileSync('sample.pdf',srcB);
 const run=async(name,bytes,o,range)=>{const d=await L.PDFDocument.load(bytes),s=H.readSource(d,null),l=H.parseRange(range,s.length),p=H.plan(o,l.length,s[0].w,s[0].h);assert(p.ok,name);fs.writeFileSync(`out-${name}.pdf`,await H.write(L,d,s,l,o,p,name));console.log(name,p.sheets.length,p.plates,p.blanks)};
 await run('saddle4',srcB,{...base,creep:.5});
 await run('perfect16',srcB,{...base,binding:'perfect',sheetPages:16,spineGap:3,paperW:788,paperH:545,gripper:12});
 await run('turn',srcB,{...base,binding:'perfect',sheetPages:8,spineGap:3,turn:true,paperW:788,paperH:545});
 // spreads, every rotation, text at left/right halves
 for(const rot of[0,90,180,270]){const d=await L.PDFDocument.create();const sp=[['BACK','FRONT'],['p2','p3'],['p4','p5'],['p6','p7']];const W=600,h=420;for(const [a,b] of sp){const v=rot%180?d.addPage([h,W]):d.addPage([W,h]);v.setRotation(L.degrees(rot));const T=(x,y)=>rot==0?[x,y]:rot==90?[h-y,x]:rot==180?[W-x,h-y]:[y,W-x];for(const [t,x] of[[a,60],[b,360]]){const [X,Y]=T(x,200);v.drawText(t,{x:X,y:Y,size:50,rotate:L.degrees(rot)})}}
  const by=await d.save(),dd=await L.PDFDocument.load(by),z=H.splitSpreads(H.readSource(dd,null),'auto',false);assert.equal(z.src.length,8);assert(z.cover);const l=z.src.map((_,i)=>i+1),o={...base,cropMarks:false,foldMarks:false,regMarks:false,label:false},p=H.plan(o,8,z.src[0].w,z.src[0].h);assert(p.ok);fs.writeFileSync('sp'+rot+'.pdf',await H.write(L,dd,z.src,l,o,p,'s'))}
 // rotated source + blank page without Contents
 const d=await L.PDFDocument.create();for(let r=0;r<4;r++){const g=d.addPage(r%2?[595,420]:[420,595]);g.setRotation(L.degrees(r*90));g.drawText('R'+r*90,{x:g.getWidth()/2-60,y:g.getHeight()/2-20,size:60,rotate:L.degrees(0)});g.drawRectangle({x:0,y:0,width:60,height:20})}d.addPage([420,595]);
 await run('rot',await d.save(),{...base});
 await run('tumble',srcB,{...base,flip:'long'});
})();
