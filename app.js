(()=>{'use strict';
// おでかけプラン：画面と動き。保存と控えは、このファイルの後ろのほうにある
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const m=s=>{const[a,b]=s.split(':');return a*60+ +b},f=n=>Math.floor(n/60)%24+':'+String(n%60).padStart(2,'0'),f2=n=>f(n).padStart(5,'0');
const len=n=>n<60?n+'分':Math.floor(n/60)+'時間'+(n%60?n%60+'分':''),clone=o=>JSON.parse(JSON.stringify(o)),up5=n=>Math.ceil(n/5)*5;
// 1日(day.s)は、共通の予定と分かれ道(br)が並んだ一覧。分かれ道の中に道(opts)が最大3つあり、必ず次の共通の予定に戻る。
// 予定：time=着く時刻(分) dur=いる時間 mv=前からの移動(null=未入力) pn=その移動がどこからか chk=移動の要確認 st=''|done|skip
// 分かれ道：pick=選んだ道(未選択はnull) off=使わずに終わった　道：out=次の共通の予定までの移動
let cnt=0;const uid=()=>Date.now().toString(36)+(cnt=(cnt+1)%1296).toString(36).padStart(2,'0')+Math.random().toString(36).slice(2,4).padEnd(2,'0');
const S=(name,time,dur,mv,memo='',q=name,alts=[],o={})=>({id:uid(),name,time:m(time),dur,mv,memo,q,alts,url:'',fixed:false,chk:false,pn:'',st:'',at:null,...o});
const A=(name,dur,mv,memo,q,why,url='')=>({name,dur,mv,memo,q,why,url});
const P=(name,dur,memo,q)=>S(name,'10:00',dur,null,memo,q);
const O=(name,out,s)=>({id:uid(),name,out,pn:'',chk:false,s}),B=opts=>({id:uid(),br:true,time:600,pick:null,off:false,opts});
// プランが1つもないときの空の入れ物
const NIL={id:'',days:[]};
let W={plans:[],pool:[],i:0,view:'home',flt:''},d=NIL,past=[],timer,sel=[];
const act1=()=>d.days[W.view=='plan'?d.cur:tod()],live=l=>l.filter(x=>!x.st&&!x.br);
const boxes=()=>d.days.flatMap(y=>[y.s,...y.s.filter(n=>n.br).flatMap(n=>n.opts.map(o=>o.s))]);
const all=()=>[...boxes().flat(),...d.days.flatMap(y=>y.s.filter(n=>n.br).flatMap(n=>n.opts)),...W.pool];
const find=i=>all().find(x=>x.id==i),box=x=>boxes().find(l=>l.includes(x)),brOf=x=>d.days.flatMap(y=>y.s).find(n=>n.br&&n.opts.some(o=>o===x||o.s.includes(x)));
const dayOf=x=>d.days.findIndex(y=>y.s.includes(x)||y.s.some(n=>n.br&&n.opts.some(o=>o===x||o.s.includes(x))));
// 分かれ道の中で、実際に行った・やめた予定（道を変えても残る）
const shown=n=>Math.min(n.view??n.pick??0,n.opts.length-1);
const hist=n=>n.opts.flatMap(o=>o.s).filter(x=>x.st).sort((a,b)=>(a.at??a.time)-(b.at??b.time));
const path=y=>y.s.flatMap(n=>n.br?[...hist(n),...(n.pick==null||n.off?[]:live(n.opts[n.pick].s))]:[n]);
// これからの順番（まだ選んでいない分かれ道は1つとして数える）
const seq=y=>{const did=path(y).filter(x=>x.st=='done').map(x=>x.name);return y.s.flatMap(n=>n.br?(n.off?[]:n.pick==null?[n]:live(n.opts[n.pick].s).filter(x=>!did.includes(x.name))):n.st?[]:[n])};
const todo=()=>seq(d.days[tod()]);
const after=(y,n)=>y.s.slice(y.s.indexOf(n)+1).find(z=>z.br||!z.st);
const lastDone=()=>path(d.days[tod()]).filter(x=>x.st=='done').sort((a,b)=>a.at-b.at).at(-1);
const dl=i=>{const[y,a,b]=d.date.split('-').map(Number),t=new Date(y,a-1,b+i);return`${t.getMonth()+1}月${t.getDate()}日（${'日月火水木金土'[t.getDay()]}）`};
const mvT=x=>x.mv==null?'移動 未入力':`移動 ${len(x.mv)}${x.chk?'（要確認）':''}`;
const say=(t,u)=>{clearTimeout(timer);$('toast').firstElementChild.textContent=t;$('undo').hidden=!u;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,5000)};
let stale=false;const shut=()=>{$('veil').hidden=true;if(stale){stale=false;draw()}};
const sheet=h=>{$('sheet').innerHTML=h+'<button class="x" data-a="shut">閉じる</button>';$('veil').hidden=false;$('sheet').scrollTop=0;$('toast').hidden=true;$('sheet').focus({preventScroll:true});photos()};
// 移動時間を入れたときと前の場所が違えば「要確認」。own は今回入れ直したもの、init は最初の見本
function refresh(own,init){for(const y of d.days){let p='';const see=x=>{if(init||x.id==own)x.pn=p;x.chk=x.mv!=null&&!!p&&x.pn!=p;p=x.name};
 for(const n of y.s){if(!n.br){if(n.st!='skip'){if(p==null){n.chk=false;p=n.name}else see(n)}continue}
  const p0=p;let pk=p0;n.opts.forEach((o,i)=>{p=p0==null?'':p0;if(n.pick==i)for(const h of hist(n))if(h.st=='done'&&!o.s.includes(h))p=h.name;for(const x of o.s)if(x.st!='skip')see(x);
   if(init||o.id==own)o.pn=p;o.chk=o.out!=null&&o.pn!=p;if(n.pick==i)pk=p});p=n.pick==null?null:pk}}}
// 時刻を決める：i番目から、前の予定が終わる時刻 e をもとに順に並べる
function flow(y,i,e){let arr=null;for(;i<y.s.length;i++){const n=y.s[i];
 if(!n.br){if(n.st=='skip')continue;if(n.st){e=Math.max(n.time,n.at)+n.dur;arr=null;continue}
  if(!n.fixed)n.time=arr??(e==null?n.time:e+(n.mv||0));e=n.time+n.dur;arr=null;continue}
 if(n.off)continue;const h=hist(n).filter(x=>x.st=='done').at(-1);let s=h?Math.max(h.time,h.at)+h.dur:arr??e??n.time;if(!h)n.time=s;
 const ends=n.opts.map(o=>{let q=s;for(const x of live(o.s)){if(!x.fixed)x.time=q+(x.mv||0);q=x.time+x.dur}return q});
 if(n.pick!=null){e=ends[n.pick];arr=null}else{const k=shown(n);e=ends[k];arr=e+(n.opts[k].out||0)}}}
function planFlow(y,o){const i=y.s.findIndex(n=>n.br?!n.off:!n.st);if(i<0)return;const a=y.s[i];
 if(a.br){const b=y.s.slice(0,i).filter(x=>x.st=='done').at(-1);return flow(y,i,b?Math.max(b.time,b.at)+b.dur:null)}
 if(o&&o.x!==a&&!a.fixed)a.time=o.fixed&&y.s.includes(o.x)?Math.max(0,o.time-(o.x.mv||0)-a.dur):o.time;
 flow(y,i+1,a.time+a.dur)}
const act=(t,fn,own)=>{past.push(JSON.stringify(W));if(past.length>12)past.shift();const o=d.days.map(y=>{const x=y.s.find(n=>n.br||!n.st);return x&&!x.br?{x,time:x.time,fixed:x.fixed}:null});
 fn();if(W.view=='plan')d.days.forEach((y,i)=>planFlow(y,o[i]));refresh(own);shut();draw();say(t,true)};
// その道を選んだときの終わりと、次の時間固定に足りない分
const tryOpt=(y,n,o,s)=>{let e=s;const did=path(y).filter(x=>x.st=='done').map(x=>x.name),l=live(o.s).filter(x=>!did.includes(x.name));for(const x of l){const t=e+(x.mv||0);e=(x.fixed?Math.max(x.time,t):t)+x.dur}const z=after(y,n);return{l,e,z,lack:z&&z.fixed?e+(o.out||0)-z.time:-1}};
const startOf=(y,n)=>mode()=='before'?n.time:n.pick==null&&!hist(n).length?(seq(y)[0]===n?Math.max(now(),n.time):n.time):n.pick!=null&&!n.opts[n.pick].s.includes(seq(y)[0])?n.time:now();
const trouble=()=>{const y=d.days[tod()],t=todo();let e=null;for(let i=0;i<t.length;i++){const x=t[i];
 if(x.br){const s=e??Math.max(now(),x.time),r=x.opts.map(o=>tryOpt(y,x,o,s)).sort((a,b)=>a.lack-b.lack)[0];if(r.z?.fixed&&r.lack>0)return msg(r.z,r.lack);e=null;i++;if(t[i]&&!t[i].br)e=t[i].time+t[i].dur;else i--;continue}
 if(e!=null&&x.fixed&&e+(x.mv||0)>x.time)return msg(x,e+(x.mv||0)-x.time);e=(i?x.time:Math.max(x.time,now()))+x.dur}return''};
const msg=(x,n)=>`「${x.name}」（${f(x.time)}・時間固定）に${len(n)}ほど間に合わなくなりそうです。「予定を変える」で減らしてください`;
const top=c=>document.documentElement.style.setProperty('--sk',c);
function draw(){const v=W.view;if(v!='day')top('#1f6fb5');for(const k of['home','pool','plan','day','memo'])$(k+'v').hidden=v!=k;
 ({home:drawHome,pool:drawPool,plan:drawPlan,day:drawDay,memo:drawMemo})[v]();if(v=='home')status();photos();save()}
const ymd=v=>{const[y,a,b]=v.split('-').map(Number);return new Date(y,a-1,b)},iso=t=>`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
// 夜中の4時までは前の日とみなす（時刻は24時をこえて数える）
const real=()=>{const t=new Date();return new Date(t-4*36e5)},today=()=>iso(real());
const mins=()=>{const t=new Date(),n=t.getHours()*60+t.getMinutes();return n<240?n+1440:n},tm=v=>{const n=m(v);return n<240?n+1440:n};
// おでかけの前(before)・当日(on)・過ぎた(past)
const mode=()=>{const n=until(d);return n>0?'before':n>-d.days.length?'on':'past'};
const tod=()=>{const k=mode();if(k=='on')return-until(d);if(k=='before')return 0;const i=d.days.findIndex(y=>seq(y).length);return i<0?d.days.length-1:i};
const now=()=>{const k=mode();return k=='on'?mins():k=='before'?0:seq(d.days[tod()])[0]?.time??0};
const day=v=>{const t=ymd(v);return`${t.getMonth()+1}月${t.getDate()}日（${'日月火水木金土'[t.getDay()]}）`};
const span=p=>{const e=ymd(p.date);e.setDate(e.getDate()+p.days.length-1);return day(p.date)+(p.days.length>1?`〜${day(iso(e))}`:'')};
const until=p=>Math.round((ymd(p.date)-ymd(today()))/864e5),left=p=>{const n=until(p);return n>0?`あと${n}日`:n>-p.days.length?'今日':`${-n}日前`};
const gone=p=>p.days.flatMap(y=>path(y)).filter(x=>x.st=='done');
const SKY='<svg viewBox="0 0 390 56" preserveAspectRatio="none" aria-hidden="true"><path d="M0 56V34h34V22h30v14h26V16h8V8h4v8h10v20h40V26h36v10h30V14h28v22h34V24h30v12h40V20h20v14h20v22z" fill="#0003"/><path d="M0 56V46q24-12 48 0 26-14 54-2 30-12 60 2 30-14 62 0 26-12 56 0 30-14 58 0 26-10 52 0v10z" fill="var(--bg)"/></svg>';
function drawHome(){const next=W.plans.filter(p=>!p.done).sort((a,b)=>a.date<b.date?-1:1),n=next[0],idx=p=>W.plans.indexOf(p);
 $('inb').hidden=!news().length;$('inb').textContent=`Claudeから${news().length}件届いています`;$('hero').dataset.a=n?'open':'newplan';$('hero').dataset.k=n?idx(n):0;
 const st=n&&n.days[0].s.find(x=>!x.st);
 const old=n&&until(n)<=-n.days.length;$('hero').innerHTML=SKY+(n?`<b${old?' class="s"':''}>${old?'思い出に残す？':left(n)}</b><strong>${esc(n.title)}</strong><span>${span(n)}${st&&!st.br?`・${f(st.time)} ${esc(st.name)}`:''}</span>`:'<b class="s">次はどこ行く？</b><span>押すと、新しいおでかけを作れます</span>');
 $('also').innerHTML=next.slice(1,3).map(p=>`<button data-a="open" data-k="${idx(p)}">${esc(p.title)}<small>${left(p)}</small></button>`).join('')+(next.length>3?`<button data-a="upc">ほかの予定<small>${next.length-3}件</small></button>`:'');
 $('flt').innerHTML='<b>思い出</b>'+[['','すべて'],['date','デート'],['trip','旅行']].map(([k,t])=>`<button data-a="flt" data-v="${k}" aria-pressed="${W.flt==k}">${t}</button>`).join('');
 const o=W.plans.filter(p=>p.done&&(!W.flt||p.kind==W.flt)).sort((a,b)=>a.date<b.date?1:-1);
 $('mems').innerHTML=o.map(p=>{const g=gone(p),ph=g.flatMap(x=>x.photos||[])[0];return`<button data-a="open" data-k="${idx(p)}"><div class="im${ph?' ph':''}">${ph?`<img data-p="${esc(ph)}" alt="">`:'写真はまだありません'}</div><b>${esc(p.title)}</b><small>${day(p.date)}・${g.length}か所</small></button>`}).join('')||'<p class="no">まだありません。おでかけが終わると、ここに並びます。</p>'}
function drawMemo(){const g=gone(d),ph=g.flatMap(x=>x.photos||[]).length;$('mh').children[1].textContent=d.title;$('mh').children[2].textContent=`${span(d)}・${g.length}か所${ph?`・写真${ph}枚`:''}`;
 $('mbody').innerHTML=`<button class="wn${d.note?'':' e'}" data-a="dnote">${esc(d.note||'この日の一言を書く')}</button>`+d.days.map((y,i)=>(d.days.length>1?`<h2>${i+1}日目・${dl(i)}</h2>`:'')+'<div>'+(path(y).filter(x=>x.st=='done').map(x=>{const p=x.photos||[];
  return`<div class="ms"><time>${f(x.at)}</time><i></i><div><h3>${esc(x.name)}</h3>${p.length?`<div class="im" style="--c:${p.length>1?2:1}">${p.map((u,k)=>`<button data-a="see" data-i="${x.id}" data-k="${k}" aria-label="写真を大きく見る"><img data-p="${esc(u)}" alt="${esc(x.name)}の写真"></button>`).join('')}</div>`:''}${x.note?`<p>${esc(x.note)}</p>`:''}<div class="ac"><button data-a="photo" data-i="${x.id}">写真</button><button data-a="note" data-i="${x.id}">一言</button><button data-a="again" data-i="${x.id}" aria-pressed="${!!x.again}">また行きたい</button></div></div></div>`}).join('')||'<p>この日の記録はありません。</p>')+'</div>').join('')+rest0()}
const rest0=()=>{const sk=d.days.flatMap(y=>y.s.flatMap(n=>n.br?hist(n):[n])).filter(x=>x.st!='done'),rd=d.days.flatMap(y=>y.s).filter(n=>n.br).flatMap(n=>n.opts.filter((o,k)=>k!=n.pick&&!o.s.some(x=>x.st=='done')&&o.s.length));
 return sk.length||rd.length?`<details><summary>行かなかった予定・選ばなかった道（${sk.length+rd.length}）</summary>${sk.map(x=>`<p>${esc(x.name)}</p>`).join('')}${rd.map(o=>`<p>道「${esc(o.name)}」：${o.s.map(x=>esc(x.name)).join(' → ')}</p>`).join('')}</details>`:''};
const badge=r=>r>0?`<b>空き ${len(r)}</b>`:r<0?`<b class="ng">${len(-r)}足りない</b>`:'';
// 一覧や当日の画面から、1回で元のページを開くボタン
const jump=x=>/^https?:\/\//.test(x.url||'')?`<a class="jump" target="_blank" rel="noopener" href="${esc(x.url)}" aria-label="${esc(x.name)}のページを開く">開く</a>`:'';
const poolRow=x=>{const k=sel.indexOf(x.id);return`<div class="wt"><button class="ck" data-a="sel" data-i="${x.id}" aria-pressed="${k>=0}" aria-label="${esc(x.name)}を選ぶ"><i>${k>=0?k+1:''}</i></button><button class="bd" data-a="pedit" data-i="${x.id}"><b>${esc(x.name)}</b><small>${esc([x.rev?'また行きたい':x.later?'また今度':'',x.dur?len(x.dur):'',x.memo].filter(Boolean).join('・')||'名前だけ')}</small></button>${jump(x)}</div>`};
function drawPool(){sel=sel.filter(i=>W.pool.some(x=>x.id==i));
 $('plist').innerHTML=W.pool.map(poolRow).join('')||'<p class="no">行きたい場所を、時間を決めずにためておけます。気になったら「＋ ためる」から足してください。</p>';
 $('pgo').textContent=sel.length?`${sel.length}か所でおでかけ`:'選んでおでかけ';$('pgo').disabled=!sel.length}
function drawPlan(){
 const y=d.days[d.cur],l=y.s.filter(x=>x.st!='skip'),n=d.days.length,ends=[];let e=null,h='',via=null;
 const conn=(t,q,b)=>`<div class="gap"><div><span class="${q?'q':''}">${t}</span>${b}</div></div>`;
 const row=x=>`<button class="st${x.fixed?' fx':''}${x.st?' ok':''}" data-a="${x.st?'past':'pedit'}" data-i="${x.id}"><time>${f(x.time)}</time><i></i><span><b>${esc(x.name)}</b><small>${len(x.dur)}${x.est?'（仮）':''}${x.alts.length?`・代わり${x.alts.length}つ`:''}</small></span>${x.st?'<small>行った</small>':x.fixed?'<span class="fix">時間固定</span>':''}</button>`;
 const one=(x,p)=>{const c=p==null?'':conn(mvT(x),x.mv==null||x.chk,x.st?'':badge(x.time-p-(x.mv||0)));return c+row(x)};
 l.forEach(x=>{
  if(!x.br){if(via){const o=via.o;h+=conn(o.out==null?'移動 未入力':`移動 ${len(o.out)}${o.chk?'（要確認）':''}`,o.out==null||o.chk,x.fixed&&!x.st?badge(x.time-via.q-(o.out||0)):'');h+=row(x)}else h+=one(x,e);
   e=x.time+x.dur;via=null;ends.push(e);return}
  const k=shown(x),o=x.opts[k];let q=e;const rows=o.s.filter(v=>v.st!='skip').map(v=>{const t=one(v,q);q=v.time+v.dur;return t}).join('');
  h+=`<div class="bx"><div class="seg" role="group" aria-label="道の切り替え">${x.opts.map((p,i)=>{const bad=!x.off&&tryOpt(y,x,p,x.time).lack>0;return`<button class="${bad?'bad':''}" data-a="tab" data-i="${x.id}" data-k="${i}" aria-pressed="${i==k}" ${bad?`aria-label="${esc(p.name)}（時間が足りない）"`:''}>${esc(p.name)}${x.pick==i?'（選択中）':''}</button>`}).join('')}</div>${rows||'<p class="no">この道はまだ空です。</p>'}<div class="ft"><button data-a="addin" data-i="${o.id}">＋ 足す</button><button data-a="cmp" data-i="${x.id}">くらべる</button><button data-a="opt" data-i="${o.id}">道を直す</button></div></div>`;
  q=q??x.time;ends.push(q);via={o,q};e=null});
 const a=l[0],t0=a?(a.br?a.opts[shown(a)].s[0]?.time??a.time:a.time):0;
 $('head').children[1].textContent=d.title;$('head').children[2].textContent=dl(d.cur)+(l.length?`・${f(t0)}〜${f(Math.max(...ends))}`:'');
 $('days').hidden=n<2||!!d.ptab;$('days').innerHTML=d.days.map((_,i)=>`<button data-a="day" data-k="${i}" aria-pressed="${i==d.cur}">${i+1}日目</button>`).join('');
 $('p1').setAttribute('aria-pressed',!d.ptab);$('p2').setAttribute('aria-pressed',!!d.ptab);$('p2').textContent=`行きたい場所（${W.pool.length}）`;
 sel=sel.filter(i=>W.pool.some(x=>x.id==i));
 $('trip').innerHTML=d.ptab?(W.pool.map(poolRow).join('')||'<p class="no">行きたい場所を、時間を決めずにためておけます。気になったら「＋ ためる」から足してください。</p>')
 :(h||'<p class="no">まだ予定がありません。「行きたい場所」から選ぶと、まとめて入れられます。</p><button class="ap" data-a="topool">行きたい場所から選ぶ</button>')+(live(y.s).length?'<button class="ap" data-a="brnew">途中を枝に分ける（晴れ・雨 など）</button>':'');
 $('today').textContent=d.ptab?'＋ ためる':'当日の画面';$('padd').textContent=d.ptab?(sel.length?`${sel.length}か所を入れる`:'選んで入れる'):'＋ 追加';$('padd').disabled=!!d.ptab&&!sel.length}
const choices=(n,plan)=>{const y=d.days[dayOf(n.opts[0])],s=plan?n.time:startOf(y,n),cur=plan?shown(n):n.pick;return n.opts.map((o,k)=>{const r=tryOpt(y,n,o,s);
 return`<button class="w pk${cur==k?' on':''}" data-a="${plan?'tab':'pick'}" data-i="${n.id}" data-k="${k}"><b>${esc(o.name)}</b>${cur==k?(plan?'（表示中）':'（いま）'):''}<span>${r.l.map(x=>esc(x.name)).join(' → ')||'予定なし'}</span><small>${r.l.length?f(r.e)+'ごろまで':''}${r.lack>0?`・<strong>「${esc(r.z.name)}」に${len(r.lack)}足りない</strong>`:''}</small></button>`}).join('')};
const names=n=>n.opts.map(o=>o.name).join('／');
function drawDay(){
 const y=d.days[tod()],t=todo(),n=t[0],st=path(y).filter(x=>x.st),dn=st.filter(x=>x.st=='done'),h=now();
 const[c0,sk]=h<m('16:00')?['#1f6fb5','#1f6fb5,#3f8fcb']:h<m('17:15')?['#b274b0','#b274b0,#7a3f86 45%,#d4553f']:['#5b70bd','#5b70bd,#1a2050 45%,#343c86'];$('sky').style.background=`linear-gradient(${sk})`;top(c0);
 $('lamps').innerHTML=h<m('16:30')?'':[40,72,108,176,214,240,262,300,352].map((x,i)=>`<rect x="${x}" y="${27+i%3*4}" width="4" height="5"/>`).join('');
 const g=n?n.time-h:0,last=lastDone(),go=n&&!n.br&&n.mv?n.time-n.mv:0;
 const md=mode();$('left').textContent=md=='before'?left(d):!n?(md=='past'?'おつかれさま':'今日はおわり'):md=='past'?left(d):n.br?'次どうする？':g>0?`あと${len(g)}`:g==0?'ちょうど時間です':`${len(-g)}すぎています`;
 $('day').textContent=(d.days.length>1?`${tod()+1}日目・`:'')+dl(tod())+(last?`・いま：${last.name}`:'');
 $('here').textContent=md=='before'?'当日になると、残り時間が出ます':md=='past'?(n?'「着いた」は予定の時刻で残ります':''):n?.br?(g>0?`${f(n.time)}ごろに出る予定`:'気分と天気で選べます'):!go?'':h<=go?`${f(go)}に出れば間に合う`:`出る時刻 ${f(go)} をすぎました`;
 $('card').innerHTML=!n?`<h1>おつかれさまでした</h1><p>${dn.length}か所に行きました。「行ったところ」に、着いた順と時刻が残っています。</p>${tod()<d.days.length-1?'':'<button class="w fin" data-a="finish">思い出に残す</button>'}`:n.br?`<div class="ch">${choices(n)}</div>`:`<div class="t"><b>${f(n.time)}</b>${n.fixed?'<span class="fix">時間固定</span>':''}<button data-a="edit" data-i="${n.id}">直す</button></div><h1>${esc(n.name)}</h1><div class="r"><p>${esc(n.memo||'メモなし')}</p>${jump(n)}<a class="map" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${encodeURIComponent(n.q||n.name)}">行き方</a></div><p class="mv${n.chk||n.mv==null?' c':''}">${mvT(n)}${n.chk||n.mv==null?'　「行き方」で確認':''}</p>`;
 const w=n?.br?'':trouble();$('warn').hidden=!w;$('warn').textContent=w;
 $('t1').setAttribute('aria-pressed',!d.tab);$('t2').setAttribute('aria-pressed',!!d.tab);
 const row=(x,time,note)=>`<li><button data-a="${x.st?'past':'edit'}" data-i="${x.id}"><time>${time}</time><span class="n">${esc(x.name)}${x.st?'':`<small>${mvT(x)}</small>`}</span>${note}</button></li>`;
 $('list').innerHTML=d.tab?(st.map(x=>x.st=='done'?row(x,f(x.at),`<small>予定 ${f(x.time)}</small>`):row(x,'―','<small>また今度</small>')).join('')||'<li class="no">まだありません</li>'):(t.slice(1).map(x=>x.br?`<li><button data-a="choose" data-i="${x.id}"><time>${f(x.time)}</time><span class="n">分かれ道<small>${esc(names(x))}</small></span></button></li>`:row(x,f(x.time),x.fixed?'<span class="fix">時間固定</span>':'')).join('')||'<li class="no">このあとの予定はありません</li>')
 +(d.days.length>1&&!d.tab?'<li><button data-a="other"><span class="n">ほかの日の予定を見る</span></button></li>':'');
 $('list').hidden=!!n?.br&&!d.tab;$('card').style.flexGrow=$('list').hidden?1:0;
 $('alt').disabled=$('shift').disabled=!n||md=='before';$('go').disabled=!n||!!n.br||md=='before';
}
const altText=a=>esc([a.why,a.memo,len(a.dur),a.mv==null?'移動 未入力':'移動'+len(a.mv)].filter(Boolean).join('・'));
const altSheet=x=>{const p=W.view=='plan';sheet(`<h2>代わりの候補</h2><p>押すと「${esc(x.name)}」と入れ替わります。元の予定は候補に残ります。</p>`+(x.alts.map((a,i)=>`<div class="al"><button class="w" data-a="swap" data-i="${x.id}" data-k="${i}">${esc(a.name)}<small>${altText(a)}</small></button>${p?`<button data-a="altdel" data-i="${x.id}" data-k="${i}" aria-label="${esc(a.name)}を消す">消す</button>`:''}</div>`).join('')||'<p>候補はまだありません。</p>')
 +(p?`<h3>候補を足す</h3><form data-f="alt" data-i="${x.id}"><label>場所の名前<input id="a-name" required maxlength="40"></label><label>どんなとき<input id="a-why" maxlength="30" placeholder="満席のとき・混んでいたら など"></label><div class="g"><label>いる時間（分）<input id="a-dur" type="number" inputmode="numeric" min="5" max="1440" required value="60"></label><label>移動（分）<input id="a-mv" type="number" inputmode="numeric" min="0" max="1440" placeholder="未入力"></label></div><button class="main">候補に足す</button></form>`:''))};
const link=x=>/^https?:\/\//.test(x?.url||'')?`<a class="lk" target="_blank" rel="noopener" href="${esc(x.url)}">元のページを開く</a>`:'';
const urlOf=i=>($(i).value.match(/https?:\/\/[^\s"'<>]+/)||[''])[0];
const urlF=x=>`<label>リンク（インスタ・サイト）<input id="f-url" inputmode="url" pattern=".*https?://.+" title="https:// から始まるリンクを貼ってください" placeholder="なくてもよい" value="${esc(x?.url||'')}"></label>`;
const later=x=>{x.st='skip';W.pool.push({...x,id:uid(),st:'',at:null,fixed:false,chk:false,mv:null,src:x.id,later:true})};
const booked=l=>{const b=l.filter(x=>x.fixed);return b.length?`<p>${b.map(x=>'「'+esc(x.name)+'」').join('')}は時間固定です。予約しているなら、お店への連絡も忘れずに。</p>`:''};
const early=x=>{const t=todo(),i=t.indexOf(x),n=t[i+1];if(i||!n||n.fixed)return 0;const w=lastDone(),from=Math.max(now(),w?w.at+w.dur:0);return Math.max(0,n.time-up5(from+(n.br?0:n.mv||0)))};
const changeSheet=x=>{const n=x.br?null:brOf(x);sheet(`<h2>予定を変える</h2><p>次は${x.br?'分かれ道です':`「${esc(x.name)}」（${f(x.time)}）`}</p>`+(n?`<button class="w" data-a="choose" data-i="${n.id}">別の道にする<small>${esc(names(n))}から選び直します</small></button>`:'')+(x.br?'':`<button class="w" data-a="alts" data-i="${x.id}">代わりに行く<small>${x.alts.length?`候補が${x.alts.length}つあります`:'候補はまだありません'}</small></button>`)+'<button class="w" data-a="rest">近くで休む<small>カフェを探して、休んだことも残します</small></button>'+(x.br?'':`<button class="w" data-a="quit" data-i="${x.id}">ここはやめる<small>「また今度」に残して、次の予定へ</small></button>`)+'<button class="w" data-a="end">今日はここまで<small>残りの予定を全部やめて「また今度」に残します</small></button>')};
const num=i=>$(i).value===''?null:+$(i).value;
const nameF=x=>`<label>場所の名前<input id="f-name" required maxlength="40" value="${esc(x?.name||'')}"></label>`;
const durF=x=>`<label>いる時間（分）<input id="f-dur" type="number" inputmode="numeric" min="5" max="1440" required value="${x?.dur||60}"></label><label>前からの移動（分）<input id="f-mv" type="number" inputmode="numeric" min="0" max="1440" placeholder="未入力" value="${x?.mv??''}"></label>`;
const memoF=x=>`<label>ひとことメモ<input id="f-memo" maxlength="60" value="${esc(x?.memo||'')}"></label>`;
const form=x=>`<form data-f="day" data-i="${x?.id||''}">${nameF(x)}<div class="g"><label>時刻<input id="f-time" type="time" required value="${f2(x?x.time:now()+30)}"></label>${durF(x)}</div>${memoF(x)}${urlF(x)}<label class="c"><input id="f-fix" type="checkbox" ${x?.fixed?'checked':''}>時間固定（ずらしても動かさない）</label><button class="main">${x?'保存':'追加する'}</button></form>`;
const nextTo=(x,k)=>{const l=box(x).filter(z=>z.br||!z.st),z=l[l.indexOf(x)+k];return z&&!z.br&&!(z.fixed&&x.fixed)?z:null};
const editSheet=x=>sheet(`<h2>${esc(x.name)}</h2><p>${f(x.time)}から${len(x.dur)}・${mvT(x)}</p><div class="g"><button data-a="move" data-i="${x.id}" data-k="-1" ${nextTo(x,-1)?'':'disabled'}>順番を前へ</button><button data-a="move" data-i="${x.id}" data-k="1" ${nextTo(x,1)?'':'disabled'}>順番を後ろへ</button><button data-a="alts" data-i="${x.id}">代わりの候補</button><button data-a="quit" data-i="${x.id}">ここはやめる</button></div>${link(x)}${form(x)}`);
// 入れる場所：「日|共通(t)か道のid|この予定のあと(0=最初)」
function posOpts(x,want){const many=d.days.length>1,out=[];d.days.forEach((y,k)=>{const D=many?`${k+1}日目 `:'';
 const add=(l,w,pre)=>{l=l.filter(z=>z!==x&&z.st!='skip');if(!l.some(z=>z.st))out.push([`${k}|${w}|0`,pre+'最初']);l.forEach((z,j)=>{if(l[j+1]?.st)return;out.push([`${k}|${w}|${z.id}`,pre+(z.br?'分かれ道':`「${z.name}」`)+'のあと'])})};
 add(y.s,'t',D);for(const n of y.s)if(n.br&&!n.off)for(const o of n.opts)add(o.s,o.id,`${D}道「${o.name}」の`)});
 const pre=want||`${d.cur}|t|`,hit=out.filter(o=>o[0].startsWith(pre)).at(-1)?.[0];
 return out.map(([v,t])=>`<option value="${v}" ${(want!==false)&&v==hit?'selected':''}>${esc(t)}</option>`).join('')}
const poolSheet=x=>sheet(`<h2>${esc(x.name)}</h2>${link(x)}<form data-f="pool" data-i="${x.id}">${nameF(x)}<label>いる時間（分）<input id="f-dur" type="number" inputmode="numeric" min="5" max="1440" placeholder="決まっていなければ空欄" value="${x.dur??''}"></label>${memoF(x)}${urlF(x)}<button class="main">保存</button></form><div style="height:8px"></div><button class="w" data-a="del" data-i="${x.id}">この場所を消す</button>`);
function planSheet(x,want){const l=x&&box(x),q=l?l.filter(z=>z.br||!z.st):[],i=q.indexOf(x);
 sheet(`<h2>${x?esc(x.name):'予定を足す'}</h2>`+(x?`<div class="g">${l?`<button data-a="pmove" data-i="${x.id}" data-k="-1" ${i>0?'':'disabled'}>順番を前へ</button><button data-a="pmove" data-i="${x.id}" data-k="1" ${i<q.length-1?'':'disabled'}>順番を後ろへ</button>`:''}<button data-a="alts" data-i="${x.id}">代わりの候補</button><button data-a="del" data-i="${x.id}">消す</button></div>${link(x)}`:'')
 +`<form data-f="plan" data-i="${x?.id||''}" data-first="${l&&i==0&&d.days.some(y=>y.s===l)?1:''}">${nameF(x)}<label>入れる場所<select id="f-pos">${l?'<option value="" selected>今のまま</option>':''}${posOpts(x,l?false:want)}<option value="pool">まだ入れない（行きたい場所へ）</option></select></label><div class="g">${durF(x)}</div><label class="c"><input id="f-fix" type="checkbox" ${x?.fixed?'checked':''}>時間固定（予約など）</label><label><span id="f-tl"></span><input id="f-time" type="time" required value="${f2(x?x.time:600)}"></label>${memoF(x)}${urlF(x)}<button class="main">${x?'保存':'追加する'}</button></form>`);formSync()}
function formSync(){if(!$('f-pos')||!$('f-fix')||$('veil').hidden)return;const F=$('f-pos').form,v=$('f-pos').value,fix=$('f-fix').checked,[k,w]=v&&v!='pool'?v.split('|'):[-1,''];
 const free=fix||(!v&&F.dataset.first)||(k>=0&&w=='t'&&!d.days[k].s.some(z=>z.id!=F.dataset.i&&(z.br||!z.st)));
 $('f-time').disabled=v=='pool'||!free;$('f-tl').textContent=v=='pool'?'時刻（予定に入れると決まります）':free?(fix?'時刻':'始まる時刻'):'時刻（自動で決まります）'}
const drop=x=>{for(const l of[...boxes(),W.pool]){const i=l.indexOf(x);if(i>=0)l.splice(i,1)}};
function place(x,v){drop(x);if(v=='pool'){x.fixed=false;x.mv=null;return W.pool.push(x)}const[k,w,a]=v.split('|'),l=w=='t'?d.days[k].s:find(w).s;x.later=false;l.splice(a!='0'?l.findIndex(z=>z.id==a)+1:l.filter(z=>z.st).length,0,x);d.cur=+k}
const swap2=(l,a,b)=>{const p=l.indexOf(a),q=l.indexOf(b);l[p]=b;l[q]=a};
function move(x,k){const y=nextTo(x,k),[a,b]=k<0?[y,x]:[x,y],s=a.time,am=a.mv||0,gap=Math.max(0,b.time-a.time-a.dur);
 if(a.fixed)b.time=Math.max(now(),a.time-b.dur-am);else if(b.fixed)a.time=b.time+b.dur+am;else{b.time=s;a.time=s+b.dur+Math.max(gap,am)}swap2(box(x),a,b)}
const shiftable=()=>{const t=todo(),e=t.findIndex(x=>x.fixed);return e<0?t:t.slice(0,e)};
const shiftBy=k=>{for(const x of shiftable()){x.time+=k;if(x.br)for(const o of x.opts)for(const z of live(o.s)){if(z.fixed)break;z.time+=k}}};
const key=x=>x.br?(hist(x)[0]?.at??(x.pick!=null?live(x.opts[x.pick].s)[0]?.time:null)??x.time):x.at??x.time,sortBox=l=>l.sort((a,b)=>key(a)-key(b));
const nm=x=>x.br?'分かれ道':`「${esc(x.name)}」`;
const optF=(n)=>`<label>道の名前<input id="o-name" required maxlength="8" value="${esc(n||'')}"></label>`;
const setNote=(t,v,k,x)=>sheet(`<h2>${t}</h2><form data-f="${k}" data-i="${x?.id||''}"><label>一言<textarea id="n-t" maxlength="200">${esc(v||'')}</textarea></label>${x?`<label>着いた時刻<input id="n-at" type="time" required value="${f2(x.at)}"></label>`:''}<button class="main">保存</button></form>`);
let phId=0;
const planF=p=>`<label>おでかけの名前<input id="s-title" required maxlength="30" value="${esc(p?.title||'')}"></label><label>種類<select id="s-kind"><option value="date" ${p?.kind!='trip'?'selected':''}>デート・日帰り</option><option value="trip" ${p?.kind=='trip'?'selected':''}>旅行</option></select></label><div class="g"><label>日付（1日目）<input id="s-date" type="date" required value="${p?.date||today()}"></label><label>日数<input id="s-n" type="number" inputmode="numeric" min="1" max="14" required value="${p?.days.length||1}"></label></div>`;
const on={shut,into:(_,k)=>{const s=sel.slice();W.i=k;d=W.plans[k];fill(s)},intonew:()=>{carry=sel.slice();on.newplan()},menu:()=>menu(),syncnow:async()=>{say(await sync()?'控えを合わせました':navigator.onLine?'控えできませんでした':'ネットにつながっていません');menu()},keydel:async()=>{cfg={token:''};await put([['kv','cfg',cfg]]);lastErr='';status();menu()},inbox:()=>inboxSheet(),take:(_,k)=>take(k),drop1:(_,k)=>refuse(k),home:()=>{W.view='home';sel=[];carry=[];$('toast').hidden=true;draw()},
 open:(_,k)=>{W.i=k;d=W.plans[k];sel=[];const n=until(d);d.ptab=0;go(d.done?'memo':n<=0?'day':'plan');$('trip').scrollTop=$('mbody').scrollTop=0},
 upc:()=>sheet('<h2>これからのおでかけ</h2>'+W.plans.filter(p=>!p.done).sort((a,b)=>a.date<b.date?-1:1).map(p=>`<button class="w" data-a="openw" data-k="${W.plans.indexOf(p)}">${esc(p.title)}<small>${span(p)}・${left(p)}</small></button>`).join('')),openw:(_,k)=>{shut();on.open(_,k)},
 newplan:()=>sheet(`<h2>おでかけを作る</h2><form data-f="newplan">${planF()}<button class="main">作る</button></form>`),
 finish:()=>{act('思い出に残しました',()=>{d.done=true;W.view='memo'});$('mbody').scrollTop=0},
 unfin:()=>act('終わっていない状態に戻しました',()=>{d.done=false;W.view='plan'}),
 delplan:()=>act(`「${d.title}」を消しました`,()=>{W.plans.splice(W.i,1);W.i=0;W.view='home'}),
 dnote:()=>setNote('この日の一言',d.note,'dnote'),note:x=>setNote(esc(x.name),x.note,'note',x),
 again:x=>act(x.again?'印を外しました':`「${x.name}」を「行きたい場所」に足しました`,()=>{x.again=!x.again;if(x.again)W.pool.push({...x,id:uid(),st:'',at:null,fixed:false,chk:false,mv:null,photos:[],note:'',src:x.id,rev:true,again:false});else W.pool=W.pool.filter(z=>z.src!=x.id)}),
 photo:x=>{phId=x.id;$('ph').value='';$('ph').click()},
 see:(x,k)=>sheet(`<h2>${esc(x.name)}</h2><img class="big" data-p="${esc(x.photos[k])}" alt="${esc(x.name)}の写真"><button class="w" data-a="phdel" data-i="${x.id}" data-k="${k}">この写真を外す</button>`),
 phdel:(x,k)=>act('写真を外しました',()=>x.photos.splice(k,1)),edit:x=>editSheet(x),pedit:x=>W.view=='pool'?poolSheet(x):planSheet(x),alts:x=>altSheet(x),addin:o=>planSheet(null,`${dayOf(o)}|${o.id}|`),
 tab:(n,k)=>{n.view=k;shut();planFlow(d.days[d.cur]);draw()},cmp:n=>sheet(`<h2>道をくらべる</h2><p>押すと、その道をしおりに出します。当日に選び直せます。</p>${choices(n,true)}`),
 sel:x=>{const i=sel.indexOf(x.id);i<0?sel.push(x.id):sel.splice(i,1);draw()},topool:()=>{d.ptab=1;draw()},
 day:(_,k)=>{d.cur=k;draw();$('trip').scrollTop=0},
 other:()=>sheet('<h2>ほかの日の予定</h2>'+d.days.map((y,i)=>i==tod()?'':`<h3>${i+1}日目・${dl(i)}</h3><p>${y.s.map(x=>`${f(x.time)}　${x.br?'分かれ道（'+esc(names(x))+'）':esc(x.name)}`).join('<br>')||'まだ予定がありません'}</p>`).join('')),
 choose:n=>sheet(`<h2>${n.pick==null?'どの道にする？':'別の道にする'}</h2><p>${hist(n).length?'行ったところは残して、これからの予定だけ入れ替えます。':'あとからでも変えられます。'}</p>`+choices(n)),
 pick:(n,k)=>{const o=n.opts[k];act(`「${o.name}」にしました`,()=>{const y=d.days[tod()],s=startOf(y,n);n.pick=n.view=k;let e=s;const l=seq(y).filter(x=>o.s.includes(x));
  l.forEach((x,i)=>{if(!x.fixed)x.time=i?e+(x.mv||0):up5(e+(x.mv||0));e=x.time+x.dur});const z=after(y,n);if(z&&!z.br){z.mv=o.out;z.pn=o.pn}flow(y,y.s.indexOf(n)+1,e)})},
 brnew:()=>{const y=d.days[d.cur],l=y.s,T=l.map((x,i)=>({x,i})).filter(o=>!o.x.br&&o.x.st!='skip');const ok=T.filter(o=>!l[o.i+1]?.br&&!l[o.i+1]?.st);if(!ok.length)return sheet('<h2>枝に分ける</h2><p>分けられる場所がありません。分かれ道の間には、共通の予定が1つ必要です。</p>');
  sheet(`<h2>途中を枝に分ける</h2><p>分かれた道は、次の共通の予定で1本に戻ります。</p><form data-f="br"><label>どこから<select id="b-from">${ok.map(o=>`<option value="${o.x.id}">「${esc(o.x.name)}」のあと</option>`).join('')}</select></label><label>どこで1本に戻る<select id="b-to"></select></label><p id="b-in"></p><div class="g"><label>いまの予定の道<input id="b-n1" required maxlength="8" value="晴れ"></label><label>もう1つの道<input id="b-n2" required maxlength="8" value="雨"></label></div><button class="main">分ける</button></form>`);brSync(true)},
 opt:o=>{const n=brOf(o),y=d.days[dayOf(o)],z=after(y,n);sheet(`<h2>道「${esc(o.name)}」</h2><form data-f="opt" data-i="${o.id}">${optF(o.name)}${z&&!z.br?`<label>「${esc(z.name)}」までの移動（分）${o.chk?'・要確認':''}<input id="o-out" type="number" inputmode="numeric" min="0" max="1440" placeholder="未入力" value="${o.out??''}"></label>`:''}<button class="main">保存</button></form><div style="height:8px"></div>${n.opts.length<3?`<button class="w" data-a="optadd" data-i="${n.id}">道をもう1つ足す<small>1か所で最大3つ</small></button>`:''}<button class="w" data-a="keep" data-i="${o.id}">この道だけにする<small>枝をやめて1本に戻します。ほかの道の場所は「行きたい場所」へ</small></button>${n.opts.length>2?`<button class="w" data-a="optdel" data-i="${o.id}">この道を消す<small>場所は「行きたい場所」に移ります</small></button>`:''}`)},
 optadd:n=>sheet(`<h2>道をもう1つ足す</h2><form data-f="optadd" data-i="${n.id}">${optF(['のんびり','疲れた','雨','晴れ'].find(v=>!n.opts.some(o=>o.name==v)))}<button class="main">足す</button></form>`),
 optdel:o=>act(`道「${o.name}」を消しました`,()=>{const n=brOf(o),k=n.opts.indexOf(o);toPool(o.s);n.opts.splice(k,1);n.pick=n.pick==null||n.pick==k?null:n.pick-(n.pick>k)}),
 keep:o=>act(`「${o.name}」の1本に戻しました`,()=>{const y=d.days[dayOf(o)],n=brOf(o),z=after(y,n);const h=hist(n).filter(x=>!o.s.includes(x));for(const q of n.opts)if(q!==o)toPool(q.s);if(z&&!z.br){z.mv=o.out;z.pn=o.pn}y.s.splice(y.s.indexOf(n),1,...h,...o.s)}),
 swap:(x,k)=>{const a=x.alts[k];act(`「${a.name}」に入れ替えました`,()=>{x.alts.splice(k,1,A(x.name,x.dur,x.mv,x.memo,x.q,'元の予定',x.url));Object.assign(x,{name:a.name,dur:a.dur,memo:a.memo,q:a.q,mv:a.mv,url:a.url||''})},x.id)},
 altdel:(x,k)=>act(`候補「${x.alts[k].name}」を消しました`,()=>x.alts.splice(k,1)),
 move:(x,k)=>act('順番を変えました',()=>move(x,k)),
 pmove:(x,k)=>act('順番を変えました',()=>{const l=box(x),t=l.filter(z=>z.br||!z.st);swap2(l,x,t[t.indexOf(x)+k])}),
 del:x=>act(`「${x.name}」を消しました`,()=>drop(x)),
 quick:()=>sheet(`<h2>行きたい場所をためる</h2><p>名前だけで大丈夫です。</p><form data-f="quick">${nameF()}${urlF()}<button class="main">ためる</button></form>`),
 quit:x=>{const e=early(x);sheet(`<h2>「${esc(x.name)}」をやめる</h2><p>場所は「また今度」に残るので、次のプランで使えます。</p>${booked([x])}`+(e>=5?`<button class="w" data-a="skip" data-i="${x.id}" data-k="${e}">やめて、後ろを${len(e)}早める<small>時間固定の予定は動きません</small></button>`:'')+`<button class="w" data-a="skip" data-i="${x.id}" data-k="0">やめる<small>後ろの予定の時刻はそのまま</small></button>`)},
 skip:(x,k)=>act(`「${x.name}」を「また今度」に残しました`,()=>{later(x);if(k)shiftBy(-k)}),
 end:()=>{const t=todo();sheet(`<h2>今日はここまでにする</h2><p>${t.map(nm).join('')}をやめます。場所は「また今度」に残ります。</p>${booked(t)}<button class="main" data-a="endok">ここまでにする</button>`)},
 endok:()=>act('おつかれさまでした',()=>{for(const x of todo())if(x.br){x.off=true;for(const o of x.opts)for(const z of live(o.s))if(!W.pool.some(p=>p.name==z.name)){W.pool.push({...z,id:uid(),fixed:false,chk:false,mv:null,later:true})}}else later(x)}),
 rest:()=>sheet(`<h2>近くで休む</h2><p>休む長さに合わせて、後ろの予定もずれます。</p><a class="lk" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('カフェ')}">Googleマップでカフェを探す</a><form data-f="rest"><label>休んだ場所<input id="r-name" required maxlength="40" value="カフェで休む"></label><label>休む時間（分）<input id="r-dur" type="number" inputmode="numeric" min="5" max="600" required value="30"></label><button class="main">いまから休む</button></form>`),
 shift:(_,k)=>act(`${len(Math.abs(k))}${k>0?'後ろ':'前'}にずらしました`,()=>shiftBy(k)),
 past:x=>sheet(`<h2>${esc(x.name)}</h2>`+(x.st=='done'?`<form data-f="at" data-i="${x.id}"><label>着いた時刻<input id="f-at" type="time" required value="${f2(x.at)}"></label><button class="main">時刻を直す</button></form><div style="height:8px"></div>`:'<p>やめた予定です。</p>')+`<button class="w" data-a="back" data-i="${x.id}">「このあと」に戻す</button>`),
 back:x=>act('「このあと」に戻しました',()=>{x.st='';x.at=null;W.pool=W.pool.filter(z=>z.src!=x.id);const n=brOf(x);if(n){n.pick=n.opts.findIndex(o=>o.s.includes(x));n.off=false}if(W.view!='plan')sortBox(box(x))})};
const toPool=l=>{for(const z of live(l))if(!W.pool.some(p=>p.name==z.name))W.pool.push({...z,fixed:false,mv:null,chk:false});l.splice(0,l.length)};
// 枝に分ける範囲：始まりの次から、戻る予定の手前まで
function brSync(first){const l=d.days[d.cur].s,i=l.findIndex(x=>x.id==$('b-from').value),c=[];for(let j=i+1;j<l.length;j++){if(l[j].br)break;c.push(l[j])}
 if(first!==false){const fxd=c.find(x=>x.fixed);$('b-to').innerHTML=c.map(x=>`<option value="${x.id}" ${x===fxd?'selected':''}>「${esc(x.name)}」で戻る</option>`).join('')+(l.slice(i+1).some(x=>x.br)?'':`<option value="end" ${fxd?'':'selected'}>戻らない（最後まで）</option>`)}
 const v=$('b-to').value,e=v=='end'?c.length:c.findIndex(x=>x.id==v),inn=c.slice(0,e);$('b-in').textContent=inn.length?`${inn.map(x=>`「${x.name}」`).join('')}が、いまの予定の道に入ります。`:'どちらの道も、空の状態から作ります。';return{i,e:inn.length}}
$('app').addEventListener('click',e=>{if(e.target.id=='veil')return shut();const b=e.target.closest('[data-a]');if(b?.dataset.a=='flt'){W.flt=b.dataset.v;return draw()}if(b)on[b.dataset.a](b.dataset.i&&find(b.dataset.i),+b.dataset.k)});
$('app').addEventListener('change',e=>{const i=e.target.id;if(/^f-(pos|fix)$/.test(i))formSync();if(i=='b-from')brSync();if(i=='b-to')brSync(false)});
$('app').addEventListener('submit',e=>{e.preventDefault();const F=e.target,k=F.dataset.f,x=F.dataset.i?find(F.dataset.i):null,val=i=>$(i).value.trim();
 if(k=='br'){const a=val('b-n1'),b=val('b-n2');if(!a||!b)return;const r=brSync(false),y=d.days[d.cur];return act('枝に分けました',()=>{const s=y.s.splice(r.i+1,r.e),z=y.s[r.i+1],o=O(a,z&&s.length?z.mv:null,s);o.pn=z?.pn||'';y.s.splice(r.i+1,0,B([o,O(b,null,[])]))})}
 if(k=='opt'){const n=val('o-name');if(!n)return;return act('保存しました',()=>{x.name=n;if($('o-out')){x.out=num('o-out');const b=brOf(x);if(b.pick!=null&&b.opts[b.pick]===x){const z=after(d.days[dayOf(x)],b);z.mv=x.out;z.pn=x.pn}}},x.id)}
 if(k=='optadd'){const n=val('o-name');if(!n)return;return act(`道「${n}」を足しました`,()=>x.opts.push(O(n,null,[])))}
 if(k=='key')return connect(val('c-key'));
 if(k=='dnote')return act('保存しました',()=>d.note=val('n-t'));
 if(k=='note')return act('保存しました',()=>{x.note=val('n-t');x.at=tm($('n-at').value)});
 if(k=='newplan'){const t=val('s-title'),v=$('s-date').value,n=+$('s-n').value,q=$('s-kind').value;if(!t||!v)return;past.push(JSON.stringify(W));W.plans.push({id:uid(),title:t,kind:q,date:v,cur:0,tab:0,ptab:W.pool.length?1:0,note:'',days:Array.from({length:n},()=>({s:[]}))});W.i=W.plans.length-1;d=W.plans[W.i];sel=[];shut();if(carry.length)return fill(carry.slice());go('plan');return say(`「${t}」を作りました`,true)}
 if(k=='at'){const v=tm($('f-at').value);return act('着いた時刻を直しました',()=>x.at=v)}
 if(k=='bulk'){let v=$('f-pos').value;const t=$('k-time')?.value,L=sel.map(find);sel=[];return act(`${L.length}か所を入れました`,()=>{for(const z of L){if(!z.dur){z.dur=60;z.est=true}if(t)z.time=tm(t);place(z,v);const c=v.split('|');v=`${c[0]}|${c[1]}|${z.id}`}const w=v.split('|')[1];if(w!='t'){const o=find(w),n=brOf(o);n.view=n.opts.indexOf(o)}d.ptab=0})}
 if(k=='pool'){const n=val('f-name');if(!n)return;const v={dur:num('f-dur'),memo:val('f-memo'),url:urlOf('f-url')};return act('保存しました',()=>{if(n!=x.name)x.q=n;x.name=n;Object.assign(x,v)})}
 if(k=='quick'){const n=val('f-name'),u=urlOf('f-url');if(!n)return;return act(`「${n}」をためました`,()=>W.pool.push(Object.assign(P(n,null,'',n),{url:u})))}
 if(k=='rest'){const n=val('r-name'),u=+$('r-dur').value;if(!n)return;return act(`「${n}」を足しました`,()=>{const t=todo()[0],z=S(n,'0:00',u,null,'',n,[],{time:now(),st:'done',at:now()}),l=t?box(t):d.days[tod()].s;l.splice(t?l.indexOf(t):l.length,0,z);if(t){const g=now()+u+(t.mv||0)-t.time;if(g>0)shiftBy(g)}})}
 if(k=='alt'){const n=val('a-name');if(!n)return;const a=A(n,+$('a-dur').value,num('a-mv'),'',n,val('a-why'));act(`候補「${n}」を足しました`,()=>x.alts.push(a));return altSheet(x)}
 if(k=='set'){const t=val('s-title'),v=$('s-date').value,n=+$('s-n').value;if(!t||!v)return;return act('保存しました',()=>{d.title=t;d.date=v;d.kind=$('s-kind').value;while(d.days.length<n)d.days.push({s:[]});while(d.days.length>n){const y=d.days.pop();toPool(y.s.flatMap(z=>z.br?z.opts.flatMap(o=>o.s):[z]))}d.cur=Math.min(d.cur,n-1);})}
 const v={name:val('f-name'),time:tm($('f-time').value),dur:+$('f-dur').value,mv:num('f-mv'),memo:val('f-memo'),url:urlOf('f-url'),fixed:$('f-fix').checked},pos=k=='plan'?$('f-pos').value:'';if(!v.name)return;
 const y=x||S(v.name,'10:00',60,null),was=y.name;
 act(x?'保存しました':`「${v.name}」を追加しました`,()=>{Object.assign(y,v);y.est=false;if(was!=v.name)y.q=v.name;if(k=='plan'){if(pos)place(y,pos)}else if(x)sortBox(box(y));else{const t=todo().find(z=>z.time>y.time),l=t?box(t):d.days[tod()].s;l.splice(t?l.indexOf(t):l.length,0,y);d.tab=0}},y.id)});
$('alt').onclick=()=>changeSheet(todo()[0]);
$('shift').onclick=()=>{const l=shiftable(),z=todo().find(x=>x.fixed);sheet(`<h2>時間をずらす</h2>`+(l.length?`<p>${l.map(nm).join('')}をまとめてずらします。${z?`「${esc(z.name)}」は時間固定なので、それ以降は動きません。`:''}</p><div class="g">${[[15,'15分 後ろへ'],[30,'30分 後ろへ'],[60,'1時間 後ろへ'],[-15,'15分 前へ']].map(([k,t])=>`<button data-a="shift" data-k="${k}">${t}</button>`).join('')}</div>`:`<p>次の「${esc(z.name)}」は時間固定なので動きません。変えるときは「直す」から時刻を変えてください。</p>`))};
$('go').onclick=()=>{const x=todo()[0];act(`${f(now())}「${x.name}」に着きました`,()=>{x.st='done';x.at=now()})};
$('add').onclick=()=>sheet('<h2>予定を足す</h2><p>時刻の順に入ります。</p>'+form());
$('padd').onclick=()=>d.ptab?bulk():planSheet();
$('set').onclick=$('mset').onclick=()=>sheet(`<h2>おでかけの設定</h2><form data-f="set">${planF(d)}<p>日数を減らすと、その日の予定は「行きたい場所」に移ります。</p><button class="main">保存</button></form><div style="height:8px"></div>${d.done?'<button class="w" data-a="unfin">しおりに戻す<small>まだ終わっていない状態にします</small></button>':'<button class="w" data-a="finish">思い出に残す<small>「着いた」を押した場所だけが残ります</small></button>'}<button class="w" data-a="delplan">このおでかけを消す</button>`);
$('hnew').onclick=()=>on.newplan();$('hpool').onclick=()=>{sel=[];go('pool');$('plist').scrollTop=0};$('qadd').onclick=()=>on.quick();
// 選んだ場所を、作りかけのおでかけか、新しいおでかけに入れる
$('pgo').onclick=()=>{const l=W.plans.filter(p=>!p.done).sort((a,b)=>a.date<b.date?-1:1);if(!l.length){carry=sel.slice();return on.newplan()}
 sheet(`<h2>どのおでかけに入れる？</h2>${l.map(p=>`<button class="w" data-a="into" data-k="${W.plans.indexOf(p)}">${esc(p.title)}<small>${span(p)}・${left(p)}</small></button>`).join('')}<button class="w" data-a="intonew">新しいおでかけを作る</button>`)};
let carry=[];const fill=l=>{sel=l;carry=[];W.view='plan';d.ptab=1;draw();bulk()};
// 写真は小さくしてから入れる
$('ph').onchange=async e=>{const L=[...e.target.files],x=find(phId),out=[];for(const F of L){const u=URL.createObjectURL(F);try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,1200/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);const u2=c.toDataURL('image/jpeg',.8),i=uid();await put([['photos',i,u2]]);pics.set(i,u2);out.push(i)}catch{}URL.revokeObjectURL(u)}
 if(!x||!out.length)return say('この写真は読み込めませんでした');act(`写真を${out.length}枚足しました`,()=>x.photos=[...(x.photos||[]),...out])};
const go=v=>{W.view=v;$('toast').hidden=true;draw()};
$('today').onclick=()=>d.ptab?on.quick():go('day');$('p1').onclick=()=>{d.ptab=0;draw()};$('p2').onclick=()=>{d.ptab=1;draw()};
const bulk=()=>{const e=!d.days[d.cur].s.length;sheet(`<h2>${sel.length}か所をしおりに入れる</h2><p>${sel.map(i=>esc(find(i).name)).join(' → ')}</p><form data-f="bulk"><label>入れる場所<select id="f-pos">${posOpts(null)}</select></label>${e?'<label>始まる時刻<input id="k-time" type="time" required value="10:00"></label>':''}<p>移動時間は未入力で入ります。いる時間が決まっていない場所は、仮に1時間とします。</p><button class="main">入れる</button></form>`)};$('toplan').onclick=()=>{d.cur=tod();go('plan')};
$('t1').onclick=()=>{d.tab=0;draw()};$('t2').onclick=()=>{d.tab=1;draw()};
$('undo').onclick=()=>{if(past.length){W=JSON.parse(past.pop());d=W.plans[W.i]||NIL;draw();say('元に戻しました')}};


addEventListener('keydown',e=>{if(e.key=='Escape')shut()});

// ---------- スマホの中の保存場所 ----------
const dbP=new Promise((ok,ng)=>{const r=indexedDB.open('odekake',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('photos')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)});
const ask=async(st,fn)=>{const q=fn((await dbP).transaction(st).objectStore(st));return new Promise((ok,ng)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>ng(q.error)})};
const get=(st,k)=>ask(st,s=>s.get(k)),keys=st=>ask(st,s=>s.getAllKeys());
// ops：[場所, 名前, 値] をまとめて書く
const put=async ops=>{const t=(await dbP).transaction(['kv','photos'],'readwrite');ops.forEach(([st,k,v])=>t.objectStore(st).put(v,k));return new Promise((ok,ng)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>ng(t.error)})};
// M 控えの管理：del 消したもの、seen 受け取り箱で済んだもの、rev 今の版、done 控え済みの版、sha 控えの目印、up 送り終えた写真、at 最後に控えた時刻
let M={del:{},seen:{},rev:0,done:0,sha:null,up:{},at:0},cfg={token:''},inb=[],ready=false,saved=new Map();
const REPO='kodama708/odekake-data';
const bare=x=>{const{u,cur,tab,ptab,...o}=x;return o};
const keep=()=>['kv','state',{plans:W.plans,pool:W.pool,M}];
// 変わったものだけ時刻(u)を付け直して保存する。画面を描くたびに呼ばれる
function save(){if(!ready)return;const seen=new Set(),t=Date.now();let ch=false;
 for(const x of[...W.plans,...W.pool]){seen.add(x.id);const j=JSON.stringify(bare(x));if(saved.get(x.id)!==j){saved.set(x.id,j);x.u=t;ch=true}}
 for(const k of[...saved.keys()])if(!seen.has(k)){saved.delete(k);M.del[k]=t;ch=true}
 if(!ch)return;M.rev++;put([keep()]).catch(()=>say('保存できませんでした。スマホの空き容量を確かめてください'));status();soon()}
const marks=()=>{saved=new Map([...W.plans,...W.pool].map(x=>[x.id,JSON.stringify(bare(x))]))};
// 写真の中身をあとから入れる
const pics=new Map();
function photos(){for(const e of document.querySelectorAll('img[data-p]:not([src])')){const i=e.dataset.p;if(pics.has(i))e.src=pics.get(i);else get('photos',i).then(v=>{if(v){pics.set(i,v);e.src=v}}).catch(()=>{})}}

// ---------- 控え（GitHub） ----------
const b64=s=>{const b=new TextEncoder().encode(s);let o='';for(let i=0;i<b.length;i+=0x8000)o+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(o)};
const unb64=t=>new TextDecoder().decode(Uint8Array.from(atob(t),c=>c.charCodeAt(0)));
const api=(p,o={},acc='application/vnd.github+json')=>fetch(`https://api.github.com/repos/${REPO}${p}`,{cache:'no-store',...o,headers:{Authorization:`Bearer ${cfg.token}`,Accept:acc,'X-GitHub-Api-Version':'2022-11-28'}});
const why=r=>r.status===401?'鍵が使えません。期限が切れたかもしれません。':r.status===403||r.status===404?'鍵の許可が合っていません。odekake-data の読み書きを許可した鍵か、確かめてください。':`控えに失敗しました（${r.status}）。あとでもう一度試します。`;
async function read(p){const r=await api(`/contents/${p}?t=${Date.now()}`);if(r.status===404)return{sha:null,raw:''};if(!r.ok)throw new Error(why(r));const j=await r.json();let raw=(j.content||'').replace(/\n/g,'');
 if(!raw&&j.size){const q=await api(`/contents/${p}?t=${Date.now()}`,{},'application/vnd.github.raw+json');if(!q.ok)throw new Error(why(q));raw=b64(await q.text())}return{sha:j.sha,raw}}
const write=(p,content,message,sha)=>api(`/contents/${p}`,{method:'PUT',body:JSON.stringify({message,content,...(sha?{sha}:{})})});
const pack=o=>({version:1,plans:o.plans.map(({cur,tab,ptab,...p})=>p),pool:o.pool,del:o.del,seen:o.seen});
// 2つの記録を合わせる。同じものは新しいほうを残す
function merge(a,b){const del={...(b.del||{})};for(const k in a.del)del[k]=Math.max(del[k]||0,a.del[k]);
 const mix=(x,y)=>{const o=new Map((x||[]).map(v=>[v.id,v]));for(const v of y||[])if(!o.has(v.id)||v.u>o.get(v.id).u)o.set(v.id,v);return[...o.values()].filter(v=>!(del[v.id]>=v.u))};
 return{plans:mix(a.plans,b.plans),pool:mix(a.pool,b.pool),del,seen:{...(b.seen||{}),...a.seen}}}
const mine=()=>({plans:W.plans,pool:W.pool,del:M.del,seen:M.seen});
const photoIds=()=>new Set(W.plans.flatMap(p=>p.days).flatMap(y=>y.s).flatMap(n=>n.br?n.opts.flatMap(o=>o.s):[n]).flatMap(x=>x.photos||[]));
let busy=false,again=false,lastErr='',syncT;
const soon=()=>{clearTimeout(syncT);syncT=setTimeout(sync,4000)};
async function sync(){clearTimeout(syncT);if(!ready||!cfg.token||!navigator.onLine){status();return false}if(busy){again=true;return false}
 busy=true;lastErr='';status();let ok=false;
 try{
  // 1. 受け取り箱（Claudeが書く。アプリは読むだけ）
  const b=await read('inbox.json');if(b.raw){try{const l=JSON.parse(unb64(b.raw)).items;inb=Array.isArray(l)?l.filter(x=>x&&x.id):[];await put([['kv','box',inb]])}catch{}}
  // 2. まだ送っていない写真
  const have=new Set(await keys('photos'));
  for(const i of photoIds())if(have.has(i)&&!M.up[i]){const v=await get('photos',i);if(!v)continue;const r=await write(`photos/${i}.jpg`,v.split(',')[1],'写真の控え');if(!r.ok&&r.status!==422)throw new Error(why(r));M.up[i]=1;await put([keep()])}
  // 3. 記録を合わせて送る
  for(let i=0;;i++){const r=await read('records.json');
   if(r.raw&&r.sha!==M.sha){const a=JSON.stringify(pack(mine())),g=merge(mine(),JSON.parse(unb64(r.raw)));if(JSON.stringify(pack(g))!==a){const cur=d?.id;W.plans=g.plans;W.pool=g.pool;M.del=g.del;M.seen=g.seen;W.i=Math.max(0,W.plans.findIndex(p=>p.id==cur));d=W.plans[W.i]||NIL;if(!W.plans.some(p=>p.id==cur))W.view='home';past=[];marks();M.rev++;if($('veil').hidden)draw();else stale=true}else M.rev++}
   const rev=M.rev;if(r.raw&&r.sha===M.sha&&M.done===rev)break;
   const text=JSON.stringify(pack(mine()));if(r.raw&&unb64(r.raw).trim()===text){M.sha=r.sha;M.done=rev;await put([keep()]);break}
   const w=await write('records.json',b64(text+'\n'),'記録の控え',r.sha);if((w.status===409||w.status===422)&&i<2)continue;if(!w.ok)throw new Error(why(w));
   M.sha=(await w.json()).content?.sha||null;M.done=rev;await put([keep()]);break}
  // 4. このスマホにない写真を取ってくる（スマホを変えたとき）
  const has=new Set(await keys('photos'));for(const i of photoIds())if(!has.has(i)){const r=await read(`photos/${i}.jpg`);if(!r.raw)continue;M.up[i]=1;await put([['photos',i,'data:image/jpeg;base64,'+r.raw],keep()]);photos()}
  M.at=Date.now();await put([keep()]);ok=true;
 }catch(e){lastErr=e instanceof TypeError?'ネットにつながりませんでした。あとでもう一度試します。':e.message}
 busy=false;status();if(W.view=='home'&&$('veil').hidden)draw();if(again){again=false;soon()}return ok}
function status(){const wait=M.rev!==M.done||[...photoIds()].some(i=>!M.up[i]);$('stat').textContent=!cfg.token?'控えなし':busy?'控え中…':lastErr?'控えできません':wait?'控え待ち':'控えOK';$('menu').classList.toggle('bad',!!cfg.token&&!!lastErr)}
function menu(){const t=new Date(M.at);sheet(`<h2>控え（バックアップ）</h2><p>${esc(lastErr)||(!cfg.token?'まだ鍵が入っていません。記録は、このスマホの中だけにあります。':M.at?`最後に控えたのは、${t.getMonth()+1}月${t.getDate()}日 ${t.getHours()}:${String(t.getMinutes()).padStart(2,'0')} です。`:'まだ控えていません。')}</p>${cfg.token?'<button class="w" data-a="syncnow">今すぐ控えを合わせる<small>Claudeからのプランも、ここで届きます</small></button>':''}
 <h3>鍵</h3><form data-f="key" autocomplete="off"><label>${cfg.token?'新しい鍵に替える':'控え用の鍵'}<input id="c-key" type="password" required placeholder="github_pat_…" autocomplete="off"></label><p id="c-err" role="alert">スマホを変えたときも、鍵を入れると記録と写真が戻ります。</p><button class="main">つなぐ</button></form>${cfg.token?'<div style="height:8px"></div><button class="w" data-a="keydel">この端末から鍵を消す<small>記録は消えません</small></button>':''}`)}
async function connect(token){if(!token||busy)return;const old=cfg,b=$('sheet').querySelector('.main');b.disabled=true;cfg={token};let er='';
 try{const r=await api('');if(!r.ok)er=why(r)}catch{er='ネットにつながりませんでした。'}
 if(er)cfg=old;else{await put([['kv','cfg',cfg]]);M.sha=null;if(!await sync())er=lastErr}
 if(er){status();b.disabled=false;$('c-err').textContent=er;return}shut();draw();say('つながりました')}

// ---------- 受け取り箱 ----------
const news=()=>inb.filter(x=>!M.seen[x.id]);
const str=(v,n=60)=>typeof v=='string'?v.slice(0,n):'',mn=v=>Number.isFinite(v)&&v>=0?Math.round(v):null;
const inStop=o=>{const u=mn(o.stay),x=S(str(o.name,40)||'名前なし','10:00',u||60,mn(o.move),str(o.memo),str(o.map,80)||str(o.name,40),(o.alts||[]).map(a=>A(str(a.name,40),mn(a.stay)||60,mn(a.move),str(a.memo),str(a.map,80)||str(a.name,40),str(a.when,30),str(a.url,500))));x.url=str(o.url,500);if(!u)x.est=true;if(/^\d{1,2}:\d\d$/.test(o.time||''))x.time=tm(o.time);x.fixed=!!o.fixed&&!!o.time;return x};
const inPlan=o=>{const p={id:uid(),title:str(o.title,30)||'おでかけ',kind:o.kind=='trip'?'trip':'date',date:/^\d{4}-\d\d-\d\d$/.test(o.date||'')?o.date:today(),cur:0,tab:0,ptab:0,note:'',days:(o.days||[[]]).map(l=>({s:(l||[]).map(n=>n.roads?B(n.roads.slice(0,3).map(q=>O(str(q.name,8)||'道',mn(q.back),(q.items||[]).map(inStop)))):inStop(n))}))};if(!p.days.length)p.days=[{s:[]}];return p};
const inboxSheet=()=>{const l=news();if(!l.length)return shut();sheet('<h2>Claudeから届いたもの</h2>'+l.map((o,k)=>{const n=(o.days||[]).flat().length;return`<div style="margin-bottom:14px"><button class="w" data-a="take" data-k="${k}"><b>${esc(str(o.title,30)||'行きたい場所')}</b>を取り込む<small>${esc([o.date?day(o.date):'',n?`${n}件の予定`:'',o.places?.length?`行きたい場所 ${o.places.length}か所`:'',W.plans.some(p=>p.id==o.replaces)?'いまのプランと入れ替わります':'',str(o.message,120)].filter(Boolean).join('・'))}</small></button><button class="x" data-a="drop1" data-k="${k}">いらない</button></div>`}).join(''))};
function take(k){const o=news()[k];if(!o)return;past=[];
 for(const q of o.places||[]){const x=P(str(q.name,40)||'名前なし',mn(q.stay),str(q.memo),str(q.map,80)||str(q.name,40));x.url=str(q.url,500);W.pool.push(x)}
 if(o.days){const p=inPlan(o),i=W.plans.findIndex(z=>z.id==o.replaces&&!z.done);if(i>=0){p.id=W.plans[i].id;W.plans[i]=p;W.i=i}else{W.plans.push(p);W.i=W.plans.length-1}
  d=p;d.days.forEach(y=>planFlow(y));refresh(0,true);W.view='plan'}
 M.seen[o.id]=Date.now();M.rev++;put([keep()]);shut();draw();say('取り込みました')}
function refuse(k){const o=news()[k];if(!o)return;M.seen[o.id]=Date.now();M.rev++;put([keep()]);soon();draw();inboxSheet()}

// ---------- 始まり ----------
addEventListener('online',sync);addEventListener('offline',status);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible'){if($('veil').hidden)draw();sync()}else if(M.rev!==M.done)sync()});
setInterval(()=>{if((W.view=='day'||W.view=='home')&&$('veil').hidden&&document.visibilityState=='visible')draw()},20000);
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
navigator.storage?.persist?.().catch(()=>{});
(async()=>{try{const[s,c,b]=await Promise.all(['state','cfg','box'].map(k=>get('kv',k)));if(s){W.plans=s.plans;W.pool=s.pool;M={...M,...s.M}}if(c)cfg=c;if(b)inb=b;marks();ready=true;
 // おでかけの途中なら、当日の画面から始める
 const i=W.plans.findIndex(p=>!p.done&&until(p)<=0&&until(p)>-p.days.length&&gone(p).length);W.i=Math.max(0,i);d=W.plans[W.i]||NIL;if(i>=0)W.view='day';draw();sync()
}catch(e){$('app').innerHTML='<div style="padding:60px 24px"><h2>記録を開けませんでした</h2><p>プライベートブラウズでは使えません。アプリを閉じて、もう一度開いてください。</p></div>'}})();
})();
