/* 막판의 겉모습. 색, 간격, 단추의 모양은 여기 한 곳에서 정하고 기능별 파일의 CSS보다 늘 뒤에 놓인다(adoptedStyleSheets).
   규칙: 바탕은 검정 하나. 칸은 면이 아니라 빈자리로 나눈다. 초록은 지금 있는 자리의 점, 그 화면에서 할 일 하나, 종이 위에서 고른 것에만 쓴다.
   글자는 12 13 14 26, 굵기는 400과 500과 600. 설명은 접어 두고 부르면 나온다 */
(function (root) {
  const d = root.document, $ = id => d.getElementById(id);
  const CSS = `
:root{--bg:#000;--ink:#f2f2f3;--mute:#929297;--line:#ffffff17;--card:#ffffff12;--on:#ffffff24;--sel:#ffffff24;--r:6px;--glass:#000;--panel:#0d0d0e;--rim:inset 0 0 0 1px #ffffff1a;--rim2:none;--head:56px;--foot:36px}
body{grid-template:var(--head) minmax(0,1fr) var(--foot)/152px minmax(0,1fr);background:#000;font-size:13px}body::before{display:none}
#shelf{background:#000}
/* 머리: 제목과 이 책에서 늘 쓰는 것 */
.bar0{gap:4px;padding:0 20px}#title{font-size:14px;font-weight:500;letter-spacing:-.01em;border-radius:var(--r)}
.round{border-radius:var(--r);font-size:14px}.chip,.dlg .chip{height:30px;line-height:30px;padding:0 10px;border-radius:var(--r);background:none;color:var(--ink);font-size:13px;font-weight:400}.chip:hover:enabled,label.chip:hover{background:var(--card)}
.chip[aria-pressed=false]{box-shadow:none;color:var(--mute)}.chip[aria-pressed=true],#drhead .chip.on{background:var(--sel)!important;color:var(--ink)!important;font-weight:500}
#export,#save{align-self:center;height:32px;margin:0;padding:0 12px;border-radius:var(--r);background:none;color:var(--ink);font-size:13px;font-weight:500}#export{margin-left:8px}#save{background:var(--card)}#export:hover{background:var(--card)}#save:hover:enabled{background:var(--on)}
[data-tab=riso] #export{margin-right:0}#save{min-width:62px}#save.kept{color:var(--mute)}#state button{margin-left:14px;color:var(--ink);font-size:13px;font-weight:500;text-decoration:underline;text-underline-offset:3px}
/* 꼬리: 이 책의 사양 한 줄 */
#ticket{background:#000!important;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;align-items:center;padding:0 20px}#chips{gap:22px}#chips>*{display:flex;align-items:baseline;gap:6px;padding:0;border:0;font-size:12px}#chips :is(small,b){font-size:12px;font-weight:400}#chips b{color:#c9c9cd}#chips button:hover{background:none}#chips button:hover b{color:#fff}
#sumbtn{display:none;color:var(--mute);font-size:12px;height:28px}#sumbtn:hover{color:var(--ink)}#sumbtn::after{content:"";display:inline-block;width:5px;height:5px;margin:0 2px 3px 8px;border:solid currentColor;border-width:1px 1px 0 0;transform:rotate(-45deg)}#sumbtn[aria-expanded=true]::after{transform:translateY(-3px) rotate(135deg)}
:is([data-tab=text]:not([data-writing]),[data-tab=plan]):not([data-sum]) #right{display:none}:is([data-tab=text]:not([data-writing]),[data-tab=plan]):not([data-wide]) #sumbtn{display:block}
/* 옆 칸 */
#rail,aside{background:#000;box-shadow:none}aside{padding:4px 20px 40px 24px}#left{border:0;padding:4px 8px 30px}
aside h3{margin:36px 0 8px;font-size:14px;font-weight:500;letter-spacing:-.01em}aside h3 small{color:var(--mute)}#over h3{font-size:13px;margin-bottom:6px}
.card,.rbox{border-top:0}.card>*+*,#over .kinds>*{border-top:0}.kv{min-height:28px;padding:3px 0}.kv>span,.row>span:first-child{color:var(--mute)}.set>span:first-child{color:var(--ink);font-weight:400}.row{min-height:38px;padding:3px 0}.kv>b{font-weight:400}
#sum,.rsum,.stksum{font-size:14px;font-weight:400;line-height:1.55}.card>p,.msgs li{padding:6px 0;color:var(--mute)}.note,.check{font-size:13px;line-height:1.6}
.ctl input,.ctl select,.set select,.set input{border-radius:var(--r)}.set select,.set input{font-weight:400;background-color:var(--card);box-shadow:inset 2px 0 var(--ink)}
/* 고르는 단추 */
.opts{gap:2px;padding:0;background:none;border-radius:var(--r)}.opts label{border-radius:var(--r);font-weight:400}.opts label:hover{background:var(--card)}
.stl.two{padding:2px;border-radius:var(--r);background:var(--card)}.stl.two button,.stl button,.autos label,#mlist button,.stl:not(.two) button{border-radius:4px}.stl:not(.two) button,.autos label{padding-inline:9px;min-height:28px;line-height:22px}
#mlist .on,.stl:not(.two) [aria-pressed=true],.stl.two [aria-pressed=true],.autos label:has(:checked),.opts label:has(:checked),.it.on{font-weight:500;background:var(--sel)!important}
.seg label{min-height:28px;border:0}.seg label:has(:checked){font-weight:500}.cvseg button{border:0}
.acts2 button,#turn,#custom,#drop,.outs button{border-radius:var(--r);background:var(--card)}#drop{border:0}#drop:hover{background:var(--on)}#custom{box-shadow:none}
select,.ph label input,.dlg input,.dlg select,#off,.ink label,.nav select,#others,.rbox input,.pn,.pd input,.gpick select,#gkeyform input,#outset :is(input,select),.it,.gh{border-radius:var(--r)!important}
:is(.tb td,.tb .th,#stages td) input,.mv button,.th button,.add{border-radius:4px!important}
/* 그 화면에서 할 일 하나 */
:is(#mput,#ggo,#rsave,#outgo,#prgo,#phbar .phadd,#newbtn,#newform>button){height:32px;min-height:32px;padding:0 14px;border-radius:var(--r);background:var(--pt);color:#000;font-size:13px;font-weight:600}:is(#mput,#ggo,#rsave,#outgo,#prgo,#newbtn,#newform>button):hover:enabled{background:#7dff63}#mput svg{display:none}#phbar .phadd{line-height:32px}
/* 화면 제목. 설명은 '?'를 누르면 나온다 */
.pane{padding:0 20px 40px}.ph{align-items:center;padding:14px 0 26px}.ph h2,#drhead h2,.gside h2{display:flex;align-items:center;gap:6px;font-size:26px;line-height:1.2;font-weight:500;letter-spacing:-.035em}.ph p{margin-top:8px;font-size:13px;line-height:1.6}
.qm{width:24px;height:24px;border-radius:50%;color:var(--mute);font-size:13px;font-weight:400;letter-spacing:0;line-height:24px}.qm::before{content:"?"}.qm:hover,.qm[aria-expanded=true]{color:var(--ink);background:var(--card)}.folded{display:none}
#mpane>.note,#phnote{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px;color:#77777c}#mpane>.note:hover,#phnote:hover{white-space:normal;color:var(--mute)}
/* 표 */
td{border-top:0}.tb{margin-bottom:34px}.th{padding:0 0 4px;border-bottom:1px solid var(--line)}.th input{font-size:14px;font-weight:500}tbody tr:hover td{background:#ffffff0a}.tb tr td:first-child{border-radius:4px 0 0 4px}
@media(hover:hover){.tb :is(.mv button:not(.wr),.grab){opacity:0}.tb tr:hover :is(.mv button,.grab),.tb .mv button:focus-visible,.tb .th:hover button{opacity:1}.bk div{opacity:0;transition:opacity .15s}.bk:is(:hover,:focus-within) div,.bk div:has(.arm){opacity:1}}
.add.big{border:0;background:var(--card)}#gantt{background:none}
.tb,#stages{margin-inline:-8px}.tb~.tb thead tr{visibility:collapse}.ph label input{min-height:32px}aside .note,#side .note{margin-inline:0}#mlist .idml{background:none}
/* 글쓰기 */
#drhead{gap:2px;padding:14px 0 12px}#drhead small{margin-left:8px}.drp{font-weight:500;font-size:26px;letter-spacing:-.03em}.drh input{font-weight:500;font-size:14px}.dri{border-top:0;padding-top:26px}#wtext,#mtext,.dlg,#rtback{border-radius:var(--r);box-shadow:none}
/* 그림판 위에 뜨는 것 */
.bdui{border-radius:8px;background:#161617;box-shadow:0 0 0 1px #ffffff14,0 8px 24px #0006;-webkit-backdrop-filter:none;backdrop-filter:none}.bdui button,#bdtools button,#sbtools button,#bdview button,#sbview button{border-radius:var(--r)!important}#bdtools,#sbtools{bottom:14px}#bdopts,#bdprops{bottom:86px}#spbar{bottom:88px}#bdview,#sbview,#sbname{top:12px}#sbname{background:none;box-shadow:none;padding:9px 6px}#sbname h2{font-weight:500}#bdtools button,#sbtools button{font-size:11px}#bdtools [aria-pressed=true],#sbtools [aria-pressed=true]{font-weight:500}
#sb{background:#000}#bd{background:#111112}.pgc,.pgc.up{border-radius:4px}.pgc{box-shadow:none}.pgc :is(h3,.nm){font-weight:500}
#acts,#pop,dialog,#state,#gdpanel{border-radius:10px;background:#161617;box-shadow:0 0 0 1px #ffffff14,0 16px 48px #000a;-webkit-backdrop-filter:none;backdrop-filter:none}dialog::backdrop{background:#000a;-webkit-backdrop-filter:none;backdrop-filter:none}#state{padding:10px 16px;font-weight:400;font-size:13px;bottom:52px}#gdpanel{bottom:48px}#gdpanel[data-side=L]{left:164px}
[data-view=both] #bookbox{background:none;border-top:0}
/* 기능별 화면에 남아 있던 알약과 선을 같은 규칙으로 */
:is(.spb,.stkh,.grow2,aside,.v3p,#vaultdo,.prr,.rph,#rside) .chip{background:var(--card)}:is(.spb,.stkh,.grow2,aside,.v3p,#vaultdo,.prr,.rph,#rside) .chip:hover:enabled,.stkh label.chip:hover{background:var(--on)}.pra select,.nav select,.rnav select,.rof button,.ckp button:not(.link),.rink button,.rall button,.rpg,.spr textarea,.smf :is(input,textarea),#sm-body,#stkpane :is(input,select),.stkway,.v3p select{border-radius:var(--r)!important}
.rof [aria-pressed=true]{font-weight:500}#sm-body,#rguide{box-shadow:none;border-radius:8px;background:var(--panel)}#rguide{padding:24px}#rguide :is(.rgh h3,h4,ol b){font-weight:500}.v3go{height:32px;border-radius:var(--r);font-size:13px;font-weight:600}.v3top,.v3nav{border-radius:8px!important;background:#161617!important;box-shadow:0 0 0 1px #ffffff14!important}
#sprows h3{border-bottom:0;padding-bottom:4px;font-size:14px;font-weight:500}.spr,.rbox li,.ckc li,.fkinds li,.rsh,#gmix li{border-color:#0000}.spr.none textarea{box-shadow:none;background:var(--card)}#gmix b,.phrow b{font-weight:500;font-size:14px}
#cklist{border-top:0}#cklist li{border-bottom:0;grid-template-columns:64px minmax(0,1fr);padding:14px 0}#cklist li>i,#cklist .ck-warn>i{padding:0;box-shadow:none;font-size:12px;font-weight:400;line-height:24px;color:var(--mute)}#cklist .ck-bad>i{padding:0 8px;border-radius:4px}.ckt{font-size:14px;font-weight:500}.ckp button:not(.link){min-height:26px;padding:0 8px;font-size:12px}#cksum b{font-size:14px;font-weight:500;letter-spacing:0}
#mlist b{width:auto!important;min-width:12px;background:none!important;color:var(--mute)!important;font-weight:400}#mlist .on b{color:var(--ink)!important}#mlist{gap:2px;padding-bottom:10px}#mlist button{height:30px;padding:0 10px}
.jump{background:#1b1b1d;color:var(--ink);font-size:12px}.jump:hover{background:#2a2a2d}#gantt{position:relative}.nodue{position:absolute;inset:100px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;pointer-events:none}.nodue p{margin:0;color:var(--ink);font-size:14px}.nodue button{pointer-events:auto;height:34px!important;padding:0 14px!important;background:#ffffff1f!important}#gantt:has(.nodue) .tg{min-height:300px}#gantt:has(.nodue):has(.tr) .nodue{position:static;padding:20px 0}#gantt:has(.nodue):has(.tr) .tg{min-height:0}#tl,#gantt{border-radius:0}.tg>.off{background:#ffffff0f}.tm em,#tmon{font-weight:500}#tmon{font-size:14px}
/* 가공: 색은 점 하나로. 판과 띠에서는 그대로 색면이다 */
#fadd{padding:0;background:none;box-shadow:none;margin-bottom:18px}#fadd :is(input,select){border-radius:var(--r)}#fadd button{min-height:36px;border-radius:var(--r);font-weight:600}#fmap svg{border-radius:4px}#flist li{border-bottom:0;min-height:38px}#flist .at{font-weight:400}
#flist select{padding-left:26px;background-color:#0000;color:var(--ink);font-weight:400;border-radius:var(--r);background-image:radial-gradient(circle,var(--c) 4.5px,#0000 5px);background-size:14px 14px;background-position:6px 50%}#flist select:hover{background-color:var(--card)}#flist input:not([type=checkbox]){background-color:#0000;color:#c9c9cd;text-overflow:ellipsis}#flist li:hover input:not([type=checkbox]),#flist input:focus{background-color:var(--card)!important}
.pr b,.mwh b,.bk .arm,#ntpl b,.stkh h3,#rview figcaption,#stkview figcaption,#outkinds label:has(:checked),dialog h2,.helpsec summary,#gpast h3,#gkey h3,#s-proof h4{font-weight:500!important}.stkh h3{font-size:14px}#outkinds label{border-radius:var(--r);font-size:13px;padding:7px 10px}.helpsec summary{font-size:14px}#ntpl :is(img,span){border-radius:3px!important}
/* 책장: 책이 먼저, 새 책은 누르면 */
#shelf{padding:0 40px 60px}#shelf>*{max-width:1240px}.sh{gap:4px;height:auto;padding:40px 0 34px}.sh h2{font-size:26px;font-weight:500;letter-spacing:-.035em}#newbtn{margin-right:8px}#shelf:not([data-new]) #newform{display:none}#shelf[data-new] #newbtn{background:var(--sel);color:var(--ink)}
#nrows .nedit{flex-direction:row;align-items:baseline;gap:8px;height:34px;padding:0 12px;line-height:34px;background:var(--card);box-shadow:none;color:var(--ink);font-weight:500}#nrows li{align-items:center}#nrows .nth{height:auto!important;min-height:0!important;line-height:0}#nrows .nth svg{width:60px;border-radius:2px}#nrows li{grid-template-columns:26px 60px minmax(120px,1fr) auto minmax(0,2.4fr) 26px}@media(max-width:800px){#nrows li{grid-template-columns:26px 60px 1fr 26px}}#npop{background:#0e0e0f;border-radius:10px}#npop :is(aside,aside *,footer):not(button,input){background:none}#npop h2,#npop h3{font-weight:500}
.dlg{margin:0 auto 48px;padding:24px;background:var(--panel);font-size:13px}#newform :is(input,select){font-size:13px;min-height:36px}#nplan legend{font-size:14px;font-weight:500}.nacts button{height:30px!important;padding:0 10px!important;border-radius:var(--r)!important;background:var(--card)!important;color:var(--ink)!important;font-weight:400!important}#nrows li,#nplan,#newform #ntpl{border-color:var(--line)}#nrows .uses span{border-radius:4px;background:none;color:var(--mute)}#nrows .uses :checked+span{background:var(--sel);color:var(--ink);font-weight:500}#nrows b{background:none;color:var(--mute);font-weight:400}
#books{grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:44px 32px}.cv{height:280px;place-items:end start}.cv span{height:280px;border-radius:1px}.bk h3{margin-top:16px;font-size:14px;font-weight:500}.bk p{font-size:12px}.bk div{margin-left:-8px;gap:0}.bk div button{padding:0 8px;background:none;color:var(--mute);font-size:12px}.bk div button:hover{color:var(--ink);background:var(--card)}.bk.on .cv span{outline:0}.bk.on h3::before{content:"";display:inline-block;width:6px;height:6px;margin-right:8px;border-radius:50%;background:var(--pt);vertical-align:2px}.smp{padding:0;border:0;color:var(--mute);font-size:12px;font-weight:400}
#shelf #vault{border-top:0;font-size:12px}
@media(min-width:1001px){
main{grid-row:2}.pane{padding-bottom:40px}aside{padding-bottom:40px}#stagebox,#mpane,[data-writing] #textpane{padding-bottom:8px!important}:is([data-tab=text]:not([data-writing]),[data-tab=plan]) #right{padding:20px 20px 18px;border-top:1px solid var(--line)}
/* 차례: 아이콘 없이 글자만. 지금 있는 묶음만 펼친다 */
/* Mac 앱은 #rail이 창을 끄는 자리라, 누르는 묶음 이름은 빼 둔다 */
.app #mode h2{-webkit-app-region:no-drag}
#rail{padding:0 0 12px}#shelfbtn:focus-visible{outline-offset:-6px}#shelfbtn{height:var(--head);min-height:var(--head);margin:0 0 14px;padding:0 0 0 24px;font-size:14px;font-weight:500}.app:not(.full) #shelfbtn{height:36px;min-height:36px}#rail svg,#rail #mode svg{display:none}
#mode{position:relative;align-content:start}.grpm{margin:0;padding:0 0 6px;border:0}.grpm h2{margin:0;padding:0 0 0 24px;font-size:14px;line-height:32px;font-weight:400;color:var(--mute);cursor:pointer}.grpm h2:hover,.grpm.now h2{color:var(--ink)}.grpm.now{padding-bottom:18px}.grpm.now h2{font-weight:500}
#mode label{min-height:29px;margin:0;padding:0 0 0 38px;font-size:14px}#mode label::before,#mode label:has(:checked)::before,#mode label:hover::before{display:none}#mode label:has(:checked){font-weight:400;color:var(--ink)}html:not([data-menudrag]) #mode .grpm:not(.now) label{display:none}
/* 화면이 하나뿐인 묶음은 이름과 항목이 같으니 하나만 보인다 */
html:not([data-menudrag]) .grpm.solo.now h2{display:none}
#mdot{position:absolute;left:25px;top:0;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:var(--pt);pointer-events:none;transition:transform .32s cubic-bezier(.3,1,.4,1)}[data-menudrag] #mdot{display:none}#menureset:not([hidden]){margin:10px 24px 4px;text-decoration:none}}
@media(max-width:1000px){#mdot,#sumbtn{display:none!important}:is([data-tab=text],[data-tab=plan]):not([data-sum]) #right{display:block}#ticket{padding:0 14px;height:40px!important}body{padding-bottom:104px}.bar0{padding:0 10px}#shelf{padding:0 16px 40px}.sh{padding:16px 0}#save,#export{height:32px!important;padding:0 10px}}
@media(max-width:560px){#gdbtn,.bar0 #export{display:none}}`;
  const sheet = new root.CSSStyleSheet(); sheet.replaceSync(CSS); d.adoptedStyleSheets = [...d.adoptedStyleSheets, sheet];

  /* 왼쪽 차례: 지금 있는 묶음만 펼치고, 초록 점이 그 화면으로 옮겨 간다 */
  function menu() {
    const box = $('mode'), last = {}, dot = d.createElement('i'); dot.id = 'mdot'; dot.setAttribute('aria-hidden', 'true'); box.append(dot);
    const now = () => box.querySelector('input:checked')?.closest('label'), groups = () => box.querySelectorAll('.grpm');
    const place = () => {
      const l = now(); if (!l) return; const g = l.closest('.grpm'); last[g.dataset.menu] = l.querySelector('input').value;
      for (const x of groups()) { x.classList.toggle('now', x === g); x.querySelector('h2').setAttribute('aria-expanded', x === g); }
      if (box.lastElementChild !== dot) box.append(dot); dot.style.transform = `translateY(${l.offsetTop + l.offsetHeight / 2}px)`;
    };
    const enter = h => { const g = h.closest('.grpm'), inputs = [...g.querySelectorAll('input')], to = inputs.find(i => i.value === last[g.dataset.menu]) || inputs[0]; if (to && !g.classList.contains('now')) { to.click(); if (g.classList.contains('solo')) to.focus({ preventScroll: true }); } };
    for (const g of groups()) g.querySelector('h2').setAttribute('role', 'button');
    box.addEventListener('click', e => { const h = e.target.closest('h2'); if (h) enter(h); });
    box.addEventListener('keydown', e => { const h = e.target.closest('h2'); if (h && !e.altKey && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); enter(h); } });
    new root.MutationObserver(place).observe(d.body, { attributes: true, attributeFilter: ['data-tab'] }); new root.MutationObserver(place).observe(d.documentElement, { attributes: true, attributeFilter: ['data-menudrag'] });
    box.addEventListener('change', place); root.addEventListener('resize', place); place();
  }
  /* 화면마다 제목 아래에 늘 있던 설명을 '?' 뒤로 접는다 */
  function hints() {
    for (const p of d.querySelectorAll('.pane .ph h2+p:not([data-qm])')) {
      p.dataset.qm = ''; p.classList.add('folded'); const b = d.createElement('button'); b.type = 'button'; b.className = 'qm'; b.setAttribute('aria-label', `${p.previousElementSibling.textContent} 설명`); b.setAttribute('aria-expanded', 'false');
      b.onclick = () => b.setAttribute('aria-expanded', String(!p.classList.toggle('folded'))); p.previousElementSibling.append(b);
    }
  }
  function start() {
    menu(); hints();
    const KEY = 'makpan-sum', sum = on => { d.body.toggleAttribute('data-sum', on); $('sumbtn').setAttribute('aria-expanded', String(on)); }; let on = false; try { on = root.localStorage[KEY] === '1'; } catch { }
    sum(on); $('sumbtn').onclick = () => { on = !on; sum(on); try { root.localStorage[KEY] = on ? '1' : ''; } catch { } };
    const shelf = $('shelf'), fresh = v => { shelf.toggleAttribute('data-new', v); $('newbtn').setAttribute('aria-expanded', String(v)); };
    $('newbtn').onclick = () => { fresh(!shelf.hasAttribute('data-new')); if (shelf.hasAttribute('data-new')) $('ntitle').focus({ preventScroll: true }); };
    new root.MutationObserver(() => { if (shelf.hidden) fresh(false); }).observe(shelf, { attributes: true, attributeFilter: ['hidden'] });
  }
  root.HKLook = { start };
})(window);
