const T=require('../app/type.js'),L=require('pdf-lib'),kit=require('@pdf-lib/fontkit'),fs=require('fs'),A=require('assert'),{execSync}=require('child_process');
const nm=Buffer.from(new Function(fs.readFileSync(__dirname+'/../app/vendor/fonts.js','utf8')+';return HK_FONTS')().nm,'base64'),font=f=>f===NM?nm:fs.readFileSync(f),NM='nm',extra='fonts/NotoSerifKR.otf'; // 나눔명조는 앱에 든 것. 오픈타입은 있을 때만
(async()=>{const m={R:[{x:20,y:20,w:111,h:165}],L:[],mirror:true,font:'nm',size:10,lead:17.5,track:-3,indent:1,align:'justify',brk:'char',gap:0,folio:'outer',fy:12,fx:17,fs:8};
const base='이 글은 시험하려고 넣은 임의의 글이다. “줄은 잘 바뀌는가?” 하고 물으면, 답은 대개 한자(漢字)를 섞어 보는 것이다. Set 2027 words in English, 그리고 숫자는 12,400번째까지 적어 본다. ';
const text='# 첫 번째 소제목\n'+Array.from({length:30},(_,i)=>`${i}번 문단. `+base.repeat(1+i%4)).join('\n')+'\n\n---\n새 쪽에서 시작.';
for(const file of [NM,...(fs.existsSync(extra)?[extra]:[])]){const face=T.face(kit,font(file)),o={masterAt:()=>m,sideAt:k=>k%2?'L':'R',faceOf:()=>face,w:148};console.time('compose');const c=T.compose(text,o);console.timeEnd('compose');
for(const p of c.pages)for(const l of p.lines){const f=m.R[0];A(l.y<=f.h);const s=l.segs.at(-1),end=s.x+[...s.t].reduce((a,ch)=>a+face.adv(ch)*l.size*T.PT+l.tc*T.PT,0)-l.tc*T.PT;A(end<=f.w+.01,end+' '+s.t)}
// 줄 머리 금칙
for(const p of c.pages)for(const l of p.lines)A(!/^[.,!?)”]/.test(l.segs[0].t),l.segs[0].t);
// 빠진 글자가 없어야 한다
const flat=s=>s.replace(/^#\s|^---$/gm,'').replace(/\s/g,'');A.equal(c.pages.flatMap(p=>p.lines.flatMap(l=>l.segs.map(s=>s.t))).join('').replace(/\s/g,''),flat(text));
console.time('draw');const d=await T.draw(L,()=>face,c.pages.map((p,i)=>({...p,master:m,side:i%2?'L':'R',label:String(i+1),head:'책 제목'})),148,210);console.timeEnd('draw');const out='ty-'+(face.cff?'otf':'ttf');fs.writeFileSync(out+'.pdf',d.bytes);console.log(c.pages.length,'쪽',d.bytes.length,T.grid(m,m.R[0]));
execSync(`pdftoppm -r 80 -png -f 1 -l 2 ${out}.pdf ${out}`);const t=execSync(`pdftotext -raw ${out}.pdf -`).toString().replace(/\s/g,'');A(/한자\((..)?\)를섞어/.test(t)&&(face.missing.size||t.includes('漢字')),t.slice(0,200));console.log('없는 글자',[...face.missing].join(''));console.log(execSync('pdffonts '+out+'.pdf').toString().split('\n').slice(2).join('|'));}
// 한계와 영역 없음
const face=T.face(kit,nm);let c=T.compose(text,{masterAt:()=>m,sideAt:()=>'R',faceOf:()=>face,w:148,limit:2});A(c.over&&c.pages.length===2);c=T.compose(text,{masterAt:()=>({...m,R:[]}),sideAt:()=>'R',faceOf:()=>face,w:148});A(c.empty);
c=T.compose('가나다',{masterAt:()=>({...m,R:[{x:0,y:0,w:2,h:100}]}),sideAt:()=>'R',faceOf:()=>face,w:148});A(c.pages[0].lines.length===3);
c=T.compose('가\n'.repeat(5),{masterAt:()=>({...m,indent:0,R:[{x:0,y:0,w:50,h:10},{x:0,y:20,w:50,h:10}]}),sideAt:()=>'R',faceOf:()=>face,w:148});console.log(c.pages.map(p=>p.lines.map(l=>l.f).join('')).join('|'));console.log('type ok')})().catch(e=>{console.error(e);process.exit(1)})
