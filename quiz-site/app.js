const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>esc(s).replace(/`([^`]*)`/g,'<code>$1</code>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/!\[([^\]]*)\]\(((?:[^()]|\([^()]*\))+)\)/g,'<img src="$2" alt="$1" title="$1" onerror="this.replaceWith(\'【找不到圖片：\'+this.getAttribute(\'src\').slice(0,60)+\'】\')">').replace(/\n/g,'<br>');
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('quiz:'+k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem('quiz:'+k,JSON.stringify(v));return true}catch(e){alert('瀏覽器無法儲存資料（空間不足或封鎖了儲存功能）');return false}};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const mmss=s=>String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0');

/* ---------- 題庫 ---------- */
const builtin=window.QUIZ_BANKS||[];
let custom=load('banks',[]);
const allBanks=()=>[...builtin.filter(b=>!custom.some(c=>c.name===b.name)),...custom];
let bank,QS=[],WARN=[],data,sel,S=null,timer=null;
const cfg=Object.assign({mode:'30',count:50,limit:0,view:'one',shuffle:true,instant:true},load('cfg',{}));
function useBank(name){
  const list=allBanks();bank=list.find(b=>b.name===name)||list[0];
  const r=bank?parseBank(bank.md):{qs:[],warn:[]};QS=r.qs;WARN=r.warn;
  data=Object.assign({history:[],wrong:{},star:{}},bank?load('d:'+bank.name,{}):{});
  sel=new Set(QS.map(q=>q.chap));if(bank)save('current',bank.name);
  badge();
}
const persist=()=>{if(bank)save('d:'+bank.name,data);badge()};
function badge(){
  for(const [id,n] of [['#badge',byId(data.wrong).length],['#hbadge',data.history.length]]){const b=$(id);b.textContent=n;b.hidden=!n}
  $('#sub').textContent=bank?bank.name+'・'+QS.length+' 題':'尚未匯入題庫';
}
const nav=p=>document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.p===p));
const chapters=()=>[...new Set(QS.map(q=>q.chap))];
const byId=ids=>QS.filter(q=>ids[q.id]);

/* ---------- 導覽與首頁 ---------- */
function go(p){
  if(S&&!S.done){if(!confirm('要放棄目前這次測驗嗎？'))return}
  clearInterval(timer);S=null;scrollTo(0,0);nav(p==='home'&&!QS.length?'banks':p);
  ({home,history:historyPage,wrong:wrongPage,all:overview,banks:bankPage})[p]();
}
const bankSelect=fn=>`<select onchange="${fn}">${allBanks().map(b=>`<option ${b.name===bank.name?'selected':''}>${esc(b.name)}</option>`).join('')}</select>`;
const average=()=>data.history.length?Math.round(data.history.reduce((a,x)=>a+x.score,0)/data.history.length)+' 分':'--';
function homeBank(i){useBank(allBanks()[i].name);view.chap='';view.key='';home()}
function home(){
  if(!QS.length){bankPage();return}
  const pool=QS.filter(q=>sel.has(q.chap)).length,wn=byId(data.wrong).length,sn=byId(data.star).length;
  const total=cfg.mode==='all'?pool:Math.min(pool,cfg.mode==='30'?30:cfg.count);
  const val=v=>typeof v==='string'?`'${v}'`:v;
  const seg=(k,list)=>`<div class="seg">${list.map(([v,l])=>`<button class="${cfg[k]===v?'on':''}" onclick="setCfg('${k}',${val(v)})">${l}</button>`).join('')}</div>`;
  const toggle=(k,title,desc)=>`<button class="toggle" role="switch" aria-checked="${cfg[k]}" onclick="setCfg('${k}',${!cfg[k]})"><span><b>${title}</b><small>${desc}</small></span><i class="switch ${cfg[k]?'on':''}"></i></button>`;
  const mode=(v,title,tag,tone,desc)=>`<button class="mode ${cfg.mode===v?'on':''}" onclick="setCfg('mode','${v}')"><span class="between row0"><b>${title}</b><span class="tag ${tone}">${tag}</span></span><small>${desc}</small></button>`;
  app.innerHTML=`
  <section class="hero"><div><span class="pill">${chapters().length} 個章節・可離線使用</span><h1>${esc(bank.name)} 練習工作台</h1>
  <p>共 <b>${QS.length}</b> 題，自由選擇章節、題數與計時方式，作答後自動整理錯題與成績。</p>
  <div class="row"><span>目前題庫</span>${bankSelect('homeBank(this.selectedIndex)')}<button onclick="go('banks')">匯入題庫</button></div></div>
  <div class="herostats">${[[data.history.length,'累積測驗次數'],[average(),'歷史平均分數'],[wn,'待複習錯題']].map(([a,b])=>`<div><big>${a}</big><span>${b}</span></div>`).join('')}</div></section>
  <div class="layout home"><div>
  <section class="card"><div class="head"><h2>1. 選擇出題模式</h2><span class="mut">目前可抽上限：<b>${pool}</b> 題</span></div>
  <div class="modes">${mode('30','30 題標準隨機','推薦','blue','從勾選章節隨機抽 30 題，適合每天練習。')}${mode('n','自訂隨機題數','自訂','gold','自己決定這次要做幾題。')}${mode('all','全部隨機','全題庫','green','所選章節的題目全部打亂做一遍。')}</div>
  ${cfg.mode==='n'?`<div class="row">題數 <input type="number" id="cnt" min="1" value="${cfg.count}" style="width:100px" onchange="setCfg('count',Math.max(1,+this.value||1))">${[30,50,80,100,120].map(n=>`<button class="${cfg.count===n?'on':''}" onclick="setCfg('count',${n})">${n}</button>`).join('')}<button onclick="setCfg('count',${pool||1})">全部上限</button></div>`:''}</section>
  <section class="card"><div class="head"><h2>2. 選擇章節範圍</h2><div class="row"><button class="link" onclick="pick(true)">全選 ${chapters().length} 章</button><button class="link" onclick="pick(false)">全不選</button></div></div>
  <div class="chips">${chapters().map((c,i)=>`<button class="chip ${sel.has(c)?'on':''}" role="checkbox" aria-checked="${sel.has(c)}" onclick="toggleChap(${i})"><i class="check"></i><b>${esc(c)}</b><span class="count">${QS.filter(q=>q.chap===c).length} 題</span></button>`).join('')}</div></section>
  </div><aside class="card"><h2>3. 計時與測驗設定</h2>
  <label class="lab">計時方式</label>${seg('limit',[[0,'正數計時'],[15,'15分'],[30,'30分'],[45,'45分'],[60,'60分']])}
  <label class="lab">作答版面</label>${seg('view',[['one','單題專注'],['list','全卷列表']])}
  ${toggle('shuffle','打亂選項順序','避免只背選項位置')}
  ${toggle('instant','逐題練習','答完立即看正解；關閉則交卷後批改')}
  <dl class="summary"><dt>本次抽題數</dt><dd>${total} 題</dd><dt>涵蓋章節</dt><dd>${sel.size} / ${chapters().length} 章</dd><dt>計時模式</dt><dd>${cfg.limit?'倒數 '+cfg.limit+' 分鐘':'正數計時'}</dd></dl>
  <button class="pri wide big" onclick="startRandom()" ${pool?'':'disabled'}>立即開始刷題（${total} 題）</button>
  <button class="wide danger" onclick="start(shuffle(byId(data.wrong)),'錯題重練')" ${wn?'':'disabled'}>針對錯題本重練（${wn} 題）</button>
  <button class="wide" onclick="start(shuffle(byId(data.star)),'星號複習')" ${sn?'':'disabled'}>★ 複習星號題（${sn} 題）</button>
  <p class="mut">紀錄只存在這台裝置的瀏覽器。快捷鍵：A–H 或 1–8 選答、← → 換題、F 標記。</p></aside></div>`;
}
function setCfg(k,v){cfg[k]=v;save('cfg',cfg);home()}
function pick(all){sel=new Set(all?chapters():[]);home()}
function toggleChap(i){const c=chapters()[i];sel.has(c)?sel.delete(c):sel.add(c);home()}
function startRandom(){
  const pool=shuffle(QS.filter(q=>sel.has(q.chap)));
  const list=cfg.mode==='all'?pool:pool.slice(0,cfg.mode==='30'?30:cfg.count);
  start(list,{30:'30 題標準隨機',n:'自訂隨機',all:'全部隨機'}[cfg.mode]+'（'+list.length+' 題）');
}

/* ---------- 作答 ---------- */
const choicesFor=q=>q.type==='match'?shuffle([...new Set(q.pairs.map(p=>p.v))]):[];
function start(list,label){
  if(!list.length)return;clearInterval(timer);nav('home');
  S={qs:list,label:label||'自選練習',i:0,ans:list.map(()=>({})),lock:list.map(()=>false),sec:0,paused:false,done:false,t:Date.now(),
     order:list.map(q=>{const a=(q.options||[]).map((_,i)=>i);return cfg.shuffle?shuffle(a):a}),
     choices:list.map(choicesFor),limit:cfg.limit*60,filter:'all'};
  timer=setInterval(()=>{if(S.paused||S.done)return;S.sec++;const t=$('#time');if(t)t.textContent=clock();
    if(S.limit&&S.sec>=S.limit){alert('時間到，自動交卷');submit(true)}},1000);
  render();scrollTo(0,0);
}
const clock=()=>'⏱ '+mmss(S.limit?Math.max(0,S.limit-S.sec):S.sec);
const multi=q=>q.answer.length>1;
function answered(q,a){
  if(q.type==='choice')return !!a.pick?.length;
  if(q.type==='fill')return !!a.text?.trim();
  return (q.type==='tf'?q.tf:q.pairs).every((_,i)=>a[i]);
}
const norm=s=>String(s).replace(/\s/g,'').toLowerCase();
function correct(q,a){
  if(!answered(q,a))return false;
  if(q.type==='choice')return a.pick.length===q.answer.length&&q.answer.every(x=>a.pick.includes(x));
  if(q.type==='fill')return norm(a.text)===norm(q.answer);
  if(q.type==='tf')return q.tf.every((s,i)=>a[i]===s.a);
  return q.pairs.every((p,i)=>a[i]===p.v);
}
const LETTERS='ABCDEFGH';
const opt=(letter,text,cls,attr,tag)=>`<button class="opt ${cls}" ${attr}><span class="key">${letter}</span><span class="text">${text}</span>${tag?`<span class="mark">${tag}</span>`:''}</button>`;
function qHTML(n){
  const q=S.qs[n],a=S.ans[n],show=S.done||S.lock[n],dis=show?'disabled':'',ok=show&&correct(q,a);
  let h=`<article class="card q ${show?(ok?'good':'bad'):''}" id="q${n}"><div class="qhead"><b class="no">第 ${n+1} 題 / 共 ${S.qs.length} 題</b>${show?`<span class="tag ${ok?'green':'red'}">${ok?'✓ 答對':answered(q,a)?'✗ 答錯':'未作答'}</span>`:''}<span class="pill">${esc(q.chap)}・原第 ${q.no} 題 ${esc(q.tag)}</span>
  <button class="starbtn" onclick="star(${n})">${data.star[q.id]?'★ 已標記':'☆ 標記'}</button></div><div class="stem">${fmt(q.stem)}${q.type==='choice'&&multi(q)?` <span class="tag gold">複選 ${q.answer.length} 項</span>`:''}</div>`;
  if(q.type==='choice')S.order[n].forEach((oi,pos)=>{
    const on=a.pick?.includes(oi),right=q.answer.includes(oi);
    h+=opt(LETTERS[pos],fmt(q.options[oi].t),show?(right?'right':on?'wrong':''):(on?'on':''),`${dis} onclick="choose(${n},${oi})"`,show?(right?(on?'✓ 你答對了':'✓ 正確答案'):on?'✗ 你的答案':''):'')});
  else if(q.type==='fill')h+=`<input style="width:100%" ${dis} value="${esc(a.text||'')}" placeholder="輸入答案" oninput="S.ans[${n}].text=this.value" onchange="render()">`;
  else (q.type==='tf'?q.tf:q.pairs).forEach((p,i)=>{
    const right=q.type==='tf'?p.a:p.v,cls=show?(a[i]===right?'right':'wrong'):'';
    h+=`<div class="sub">${fmt(q.type==='tf'?p.t:p.k)}<div class="row">`;
    if(q.type==='tf')h+=['是','否'].map(v=>`<button class="${a[i]===v?(cls||'on'):''}" ${dis} onclick="setPart(${n},${i},'${v}')">${v}</button>`).join('');
    else h+=`<select class="${cls}" ${dis} onchange="setPart(${n},${i},this.value)"><option value="">請選擇…</option>${S.choices[n].map(v=>`<option value="${esc(v)}" ${a[i]===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
    h+=(show&&a[i]!==right?`<span>正解：<b>${esc(right)}</b></span>`:'')+'</div></div>'});
  if(!show&&cfg.instant&&!(q.type==='choice'&&!multi(q)))h+=`<button class="pri" onclick="lockQ(${n})">確認答案</button>`;
  if(show)h+=explain(q,S.order[n]);
  if(!S.done&&cfg.view==='one')h+=`<div class="foot"><button onclick="jump(${n-1})" ${n?'':'disabled'}>← 上一題</button><span class="mut">第 ${n+1} / ${S.qs.length} 題</span><button class="pri" onclick="jump(${n+1})" ${n<S.qs.length-1?'':'disabled'}>下一題 →</button></div>`;
  return h+'</article>';
}
// 只顯示題庫裡有寫的解析；代號換成畫面上打亂後的代號
function explain(q,order){
  const notes=q.notes.map(n=>fmt(n.replace(/^\(([A-H])\)/,(m,l)=>{const i=(q.options||[]).findIndex(o=>o.k===l);return i<0?m:'('+LETTERS[order.indexOf(i)]+')'})
    .replace(/原題.*$/,x=>order.some((o,p)=>o!==p)?x+'（此處代號為題庫原始順序）':x)));
  if(q.type==='fill')notes.unshift('參考答案：'+fmt(q.answer));
  return notes.length?`<div class="explain"><b>解析：</b>${notes.join('<br>')}</div>`:'';
}
function choose(n,oi){
  const q=S.qs[n],a=S.ans[n];
  if(multi(q)){const s=new Set(a.pick||[]);s.has(oi)?s.delete(oi):s.add(oi);a.pick=[...s]}
  else{a.pick=[oi];if(cfg.instant)S.lock[n]=true}
  render();
}
function setPart(n,i,v){S.ans[n][i]=v;render()}
function lockQ(n){if(!answered(S.qs[n],S.ans[n])){alert('這題還沒答完');return}S.lock[n]=true;render()}
function star(n){const id=S.qs[n].id;data.star[id]?delete data.star[id]:data.star[id]=1;persist();S.done?results(true):render()}
function jump(i){S.i=i;render();if(cfg.view==='list')$('#q'+i).scrollIntoView({behavior:'smooth',block:'center'})}
function render(){
  if(S.paused){app.innerHTML=`<div class="card center"><h2>測驗計時已暫停</h2><button class="pri big" onclick="S.paused=false;render()">繼續作答</button></div>`;return}
  const done=S.qs.filter((q,i)=>answered(q,S.ans[i])).length,n=S.qs.length;
  app.innerHTML=`<div class="card topbar"><div class="row"><span class="tag blue">${esc(S.label)}</span><span>已答 <b>${done} / ${n}</b> 題</span><div class="bar mini"><i style="width:${done/n*100}%"></i></div></div>
  <div class="row"><span id="time" class="time">${clock()}</span><button class="link" onclick="S.paused=true;render()">暫停</button></div>
  <div class="row"><div class="seg">${[['one','單題'],['list','全卷']].map(([v,l])=>`<button class="${cfg.view===v?'on':''}" onclick="setView('${v}')">${l}</button>`).join('')}</div><button class="pri" onclick="submit()">交卷批改</button><button class="link" onclick="go('home')">離開</button></div></div>
  <div class="layout quiz"><div>${cfg.view==='one'?qHTML(S.i):S.qs.map((_,i)=>qHTML(i)).join('')}</div>
  <aside class="card"><div class="head"><h2>答題卡</h2><span class="mut">剩餘 ${n-done} 題未答</span></div><div class="legend"><span class="l1">已答</span><span class="l2">未答</span><span class="l3">標記</span></div>
  <div class="sheet">${S.qs.map((q,i)=>`<button class="${answered(q,S.ans[i])?'done':''} ${data.star[q.id]?'star':''} ${cfg.view==='one'&&i===S.i?'cur':''}" onclick="jump(${i})">${i+1}</button>`).join('')}</div>
  <button class="wide" onclick="nextBlank()" ${done<n?'':'disabled'}>跳至下一未作答題</button><button class="pri wide" onclick="submit()">提交作答並查看分數</button></aside></div>`;
}
function setView(v){cfg.view=v;save('cfg',cfg);render()}
function nextBlank(){
  const n=S.qs.length;
  for(let k=1;k<=n;k++){const i=(S.i+k)%n;if(!answered(S.qs[i],S.ans[i])){jump(i);return}}
}
function submit(force){
  const left=S.qs.filter((q,i)=>!answered(q,S.ans[i])).length;
  if(!force&&!confirm(left?`還有 ${left} 題未作答，確定交卷？`:'確定交卷並批改？'))return;
  clearInterval(timer);S.done=true;S.paused=false;S.t=Date.now();
  let ok=0;S.qs.forEach((q,i)=>{if(correct(q,S.ans[i]))ok++;else{const w=data.wrong[q.id]||{n:0};data.wrong[q.id]={n:w.n+1,t:S.t}}});
  data.history.push({t:S.t,score:Math.round(ok/S.qs.length*100),ok,total:S.qs.length,sec:S.sec,label:S.label,
    chaps:new Set(S.qs.map(q=>q.chap)).size,ids:S.qs.map(q=>q.id),ans:S.ans,order:S.order});
  // 只保留最近 50 次的逐題內容，避免塞滿瀏覽器空間
  data.history.slice(0,-50).forEach(x=>{delete x.ids;delete x.ans;delete x.order});
  persist();results();scrollTo(0,0);
}
const gradeOf=s=>s>=90?['A・表現優異','green']:s>=80?['B・很不錯','blue']:s>=60?['C・及格','gold']:['D・需加強複習','red'];
function results(keep){
  const y=scrollY,n=S.qs.length,r=S.qs.map((q,i)=>correct(q,S.ans[i])),ok=r.filter(Boolean).length,score=Math.round(ok/n*100);
  const blank=S.qs.map((q,i)=>!answered(q,S.ans[i])),nb=blank.filter(Boolean).length,[grade,tone]=gradeOf(score);
  const chap={};S.qs.forEach((q,i)=>{const c=chap[q.chap]||=[0,0];c[0]+=r[i];c[1]++});
  const match={all:()=>true,wrong:i=>!r[i],right:i=>r[i],star:i=>data.star[S.qs[i].id]},count=k=>S.qs.filter((_,i)=>match[k](i)).length;
  app.innerHTML=`<section class="card result"><div class="ring" style="--p:${score};--c:var(--${tone==='red'?'ng':tone==='green'?'ok':tone==='gold'?'warn':'pri'})"><div><big>${score}</big><span>分</span></div></div>
  <div><div class="row"><span class="tag ${tone}">${grade}</span><span class="tag blue">${esc(S.label)}</span></div><h1>本次答對 ${ok} / ${n} 題${ok<n?`，共有 ${n-ok} 題需要訂正`:''}</h1><div class="mut">完成時間：${new Date(S.t).toLocaleString('zh-TW')}</div>
  <div class="boxes"><div class="g"><big>${ok}</big>答對題數</div><div class="r"><big>${n-ok-nb}</big>答錯題數</div><div><big>${nb}</big>未作答</div><div><big>${mmss(S.sec)}</big>作答總耗時</div><div><big>${(S.sec/n).toFixed(1)} 秒</big>平均每題</div></div>
  <div class="row"><button class="redbtn" onclick="start(S.qs.filter((q,i)=>!correct(q,S.ans[i])),'錯題重測')" ${ok<n?'':'disabled'}>只重測本次錯題（${n-ok} 題）</button>
  <button class="pri" onclick="start(shuffle(S.qs),S.label)">同一批題目再刷一次</button><button onclick="go('home')">回到設定首頁</button><button class="link" onclick="go('history')">查看歷史紀錄</button></div></div></section>
  <div class="two"><section class="card"><div class="head"><h2>各章節答對率分析</h2><span class="mut">一眼掌握弱點章節</span></div>${Object.entries(chap).map(([c,[a,b]])=>`<div class="rate"><div class="between row0"><b>${esc(c)}</b><span>${a}/${b} 題（${Math.round(a/b*100)}%）</span></div><div class="bar"><i class="${a/b<.6?'low':''}" style="width:${a/b*100}%"></i></div></div>`).join('')}</section>
  <section class="card"><div class="head"><h2>題號對錯總覽</h2><span class="mut">點題號跳至解析</span></div><div class="sheet grid">${S.qs.map((q,i)=>`<button class="${r[i]?'right':blank[i]?'':'wrong'}" onclick="seek(${i})">${i+1}</button>`).join('')}</div></section></div>
  <div class="head"><h2>逐題批改明細</h2><div class="row">${[['all','全部'],['wrong','僅看錯題與未答'],['right','僅看答對'],['star','已標記']].map(([k,l])=>`<button class="round ${S.filter===k?'pri':''}" onclick="S.filter='${k}';results(true)">${l}（${count(k)}）</button>`).join('')}</div></div>
  ${S.qs.map((_,i)=>match[S.filter](i)?qHTML(i):'').join('')||'<p class="mut">沒有符合的題目</p>'}`;
  if(keep)scrollTo(0,y);
}
function seek(i){if(!$('#q'+i)){S.filter='all';results(true)}$('#q'+i).scrollIntoView({behavior:'smooth'})}
document.addEventListener('keydown',e=>{
  if(!S||S.done||S.paused||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(k==='arrowleft'&&S.i>0)jump(S.i-1);
  else if(k==='arrowright'&&S.i<S.qs.length-1)jump(S.i+1);
  else if(k==='f')star(S.i);
  else{let p='abcdefgh'.indexOf(k);if(p<0)p='12345678'.indexOf(k);
    const oi=S.order[S.i][p];if(k.length===1&&oi!==undefined&&!S.lock[S.i])choose(S.i,oi)}
});

/* ---------- 紀錄、錯題、總覽 ---------- */
const title=(t,desc,right='')=>`<div class="head title"><div><h1>${t}</h1><div class="mut">${desc}</div></div><div class="row">${right}</div></div>`;
const bankBar=page=>bank?`<div class="row bankbar"><b>目前題庫</b>${bankSelect(`switchBank(this.selectedIndex,'${page}')`)}<span class="mut">共 ${QS.length} 題</span></div>`:'';
function switchBank(i,page){useBank(allBanks()[i].name);view.chap='';view.key='';({history:historyPage,wrong:wrongPage,all:overview})[page]()}
const entryQs=x=>{const m=new Map(QS.map(q=>[q.id,q]));return (x.ids||[]).map((id,i)=>({q:m.get(id),i})).filter(e=>e.q)};
function review(k){
  const x=data.history[k],e=entryQs(x);if(!e.length)return;
  nav('history');
  S={qs:e.map(v=>v.q),label:x.label||'測驗',i:0,done:true,paused:false,sec:x.sec,t:x.t,filter:'all',lock:[],
     ans:e.map(v=>x.ans[v.i]||{}),order:e.map(v=>x.order[v.i]||[]),choices:e.map(v=>choicesFor(v.q))};
  results();scrollTo(0,0);
}
const wrongOf=x=>entryQs(x).filter(e=>!correct(e.q,x.ans[e.i]||{})).map(e=>e.q);
function removeEntry(k){if(!confirm('刪除這筆紀錄？'))return;data.history.splice(k,1);persist();historyPage()}
function historyPage(){
  const h=data.history,n=h.length,last=h.slice(-15);
  const pts=last.map((x,i)=>[30+i*(last.length>1?540/(last.length-1):0),110-x.score]);
  app.innerHTML=bankBar('history')+title('作答歷史紀錄','成績與逐題內容保存在這個瀏覽器，可隨時回看或匯出備份。',
  `<button onclick="backup()">匯出 JSON 備份</button><label class="filebtn">匯入備份<input type="file" accept=".json" hidden onchange="restore(this)"></label><button class="danger" onclick="clearData('history')">清空紀錄</button>`)
  +`<div class="five">${[[n,'總測驗次數'],[h.reduce((a,x)=>a+x.total,0),'累計作答題數'],[average(),'歷史平均分數'],[n?Math.max(...h.map(x=>x.score))+' 分':'--','歷史最高分數'],[mmss(h.reduce((a,x)=>a+x.sec,0)),'累計刷題時間']].map(([a,b],i)=>`<div class="card center"><big class="${i===3?'good':''}">${a}</big><span class="mut">${b}</span></div>`).join('')}</div>
  ${n>1?`<section class="card"><h2>最近 15 次分數</h2><svg viewBox="0 0 600 130" width="100%">${[0,50,100].map(v=>`<line x1="30" x2="570" y1="${110-v}" y2="${110-v}" stroke="var(--line)"/><text x="0" y="${114-v}" font-size="11" fill="var(--mut)">${v}</text>`).join('')}<polyline fill="none" stroke="var(--pri)" stroke-width="2" points="${pts.join(' ')}"/>${pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--pri)"/>`).join('')}</svg></section>`:''}
  <section class="card"><div class="head"><h2>歷次測驗列表</h2><span class="mut">共 ${n} 筆紀錄</span></div>${h.map((x,k)=>({x,k})).reverse().map(({x,k})=>{const has=entryQs(x).length,w=has?wrongOf(x).length:0,[g,tone]=gradeOf(x.score);
    return `<div class="entry"><div class="score ${tone}"><b>${+x.score}</b><small>分・${g[0]}</small></div><div class="info"><b>${esc(x.label||'測驗')}</b><div class="mut">${new Date(x.t).toLocaleString('zh-TW')}　答對 ${+x.ok} / ${+x.total}　耗時 ${mmss(x.sec)}${x.chaps?'　'+(+x.chaps)+' 章':''}</div></div>
    <div class="row">${has?`<button class="pri" onclick="review(${k})">查看對錯解析</button><button onclick="start(wrongOf(data.history[${k}]),'錯題重練')" ${w?'':'disabled'}>重練錯題 (${w})</button>`:''}<button class="link" onclick="removeEntry(${k})">刪除</button></div></div>`}).join('')||'<p class="mut">尚無紀錄</p>'}</section>`;
}
function backup(){if(!bank)return;download(bank.name+'-備份.json',JSON.stringify(data))}
async function restore(el){
  try{const d=JSON.parse(await el.files[0].text());if(!Array.isArray(d.history))throw 0;
    if(!confirm('匯入後會覆蓋目前題庫的紀錄，確定？'))return;
    data=Object.assign({history:[],wrong:{},star:{}},d);persist();historyPage()}catch(e){alert('這不是有效的備份檔')}
}
function clearData(k){if(!confirm('確定清除？無法復原'))return;data[k]=k==='history'?[]:{};persist();k==='history'?historyPage():wrongPage()}
const view={chap:'',key:'',ans:true,sort:'n'};
function card(q,w){
  const show=view.ans;let b='';
  if(q.type==='choice')b=q.options.map((o,i)=>opt(o.k,fmt(o.t),show&&q.answer.includes(i)?'right':'','tabindex="-1" data-static',show&&q.answer.includes(i)?'✓ 正確答案':'')).join('');
  if(q.type==='tf')b=q.tf.map(s=>`<div class="sub">${fmt(s.t)} ${show?'→ <b>'+s.a+'</b>':''}</div>`).join('');
  if(q.type==='match')b=q.pairs.map(p=>`<div class="sub">${fmt(p.k)} ${show?'→ <b>'+fmt(p.v)+'</b>':''}</div>`).join('');
  return `<article class="card q ${w?'bad':''}"><div class="qhead">${w?`<span class="tag red">錯 ${+w.n} 次</span>`:''}<span class="pill">${esc(q.chap)}・原第 ${q.no} 題 ${esc(q.tag)}</span>${w?`<span class="mut">最近答錯：${new Date(w.t).toLocaleString('zh-TW')}</span><button class="starbtn" onclick="master('${q.id}')">✓ 已掌握・移出錯題本</button>`:''}</div>
  <div class="stem">${fmt(q.stem)}</div>${b}${show?explain(q,(q.options||[]).map((_,i)=>i)):''}</article>`;
}
function master(id){delete data.wrong[id];persist();const y=scrollY;wrongPage();scrollTo(0,y)}
const chapSelect=()=>`<select onchange="view.chap=this.value;redraw()"><option value="">全部 ${chapters().length} 章</option>${chapters().map(c=>`<option ${view.chap===c?'selected':''}>${esc(c)}</option>`).join('')}</select>`;
const ansBox=()=>`<label><input type="checkbox" ${view.ans?'checked':''} onchange="view.ans=this.checked;redraw()"> 顯示正確答案與解析</label>`;
let redraw=()=>{};
function wrongPage(){
  redraw=wrongPage;
  const w=data.wrong,order={n:(a,b)=>w[b.id].n-w[a.id].n,t:(a,b)=>w[b.id].t-w[a.id].t,c:()=>0};
  const list=byId(w).filter(q=>!view.chap||q.chap===view.chap).sort(order[view.sort]);
  app.innerHTML=bankBar('wrong')+title('個人錯題本','自動彙整答錯與未作答的題目，方便考前加強。',
  `<button class="pri big" onclick="start(shuffle(byId(data.wrong).filter(q=>!view.chap||q.chap===view.chap)),'錯題複習')" ${list.length?'':'disabled'}>複習錯題（${list.length} 題）</button><button class="danger" onclick="clearData('wrong')">清空錯題本</button>`)
  +`<div class="card row">篩選章節：${chapSelect()}　排序方式：<select onchange="view.sort=this.value;redraw()">${[['n','錯誤次數（高→低）'],['t','最近答錯'],['c','章節順序']].map(([v,l])=>`<option value="${v}" ${view.sort===v?'selected':''}>${l}</option>`).join('')}</select>${ansBox()}</div>`
  +(list.map(q=>card(q,w[q.id])).join('')||'<p class="mut">目前沒有錯題</p>');
}
function overview(){
  redraw=overview;
  app.innerHTML=bankBar('all')+title(`完整題庫總覽（${QS.length} 題）`,'依章節與關鍵字搜尋，適合考前速讀。')
  +`<div class="card"><div class="row searchrow"><input id="kw" class="grow" placeholder="搜尋題目或選項關鍵字" value="${esc(view.key)}">${chapSelect()}${ansBox()}</div><div id="found" class="mut"></div></div><div id="list"></div>`;
  const draw=()=>{const k=view.key.toLowerCase();const l=QS.filter(q=>(!view.chap||q.chap===view.chap)&&JSON.stringify([q.stem,q.options,q.tf,q.pairs]).replace(/data:image[^)]*/g,'').toLowerCase().includes(k));
    $('#found').textContent=`顯示 ${l.length} / ${QS.length} 題`;$('#list').innerHTML=l.map(q=>card(q)).join('')};
  $('#kw').oninput=e=>{view.key=e.target.value;draw()};draw();
}

/* ---------- 題庫管理 ---------- */
function bankPage(){
  app.innerHTML=`<div class="card"><h2>匯入題庫（.zip、.md 或 .txt）</h2><p class="mut">圖片題請把題庫和圖片壓成一個 .zip，或一起選取。題庫檔名會當作題庫名稱；同名會覆蓋。格式請看下載的範本。</p>
  <div class="row"><input type="file" accept=".md,.txt,.zip,image/*" multiple onchange="importFiles(this)"></div>
  <p>或直接貼上內容：</p><input id="nm" placeholder="題庫名稱" style="width:100%"><textarea id="tx" placeholder="把題庫 Markdown 貼在這裡"></textarea>
  <div class="row"><button class="pri" onclick="addBank($('#nm').value.trim(),$('#tx').value)">匯入貼上的內容</button><button onclick="download('題庫範本.md',TEMPLATE)">下載題庫範本</button></div></div>
  <div class="card"><h2>我的題庫</h2>${allBanks().map((b,i)=>`<div class="sub row"><b>${esc(b.name)}</b><span class="mut">${parseBank(b.md).qs.length} 題・${custom.includes(b)?'存在此瀏覽器':'內建於 bank.js'}</span>
  <button onclick="useBank(allBanks()[${i}].name);go('home')">使用</button><button onclick="download(allBanks()[${i}].name+'.md',allBanks()[${i}].md)">下載</button>
  ${custom.includes(b)?`<button onclick="removeBank(${i})">刪除</button>`:''}</div>`).join('')||'尚無題庫'}
  <div class="row"><button onclick="exportBankJs()">匯出 bank.js（讓網站內建目前所有題庫）</button></div></div>
  ${WARN.length?`<div class="card"><h2>目前題庫的解析警告</h2>${WARN.map(w=>`<div>${esc(w)}</div>`).join('')}</div>`:''}`;
}
function addBank(name,md){
  if(!name){alert('請輸入題庫名稱');return}
  const r=parseBank(md);
  if(!r.qs.length){alert('沒有解析到任何題目，請對照範本格式');return}
  const next=[...custom.filter(c=>c.name!==name),{name,md}];
  if(!save('banks',next))return;
  custom=next;useBank(name);bankPage();
  alert(`「${name}」匯入 ${r.qs.length} 題`+(r.warn.length?`，另有 ${r.warn.length} 題略過（見頁面下方）`:''));
}
// 圖片縮小後轉成文字嵌進題庫，才能存在瀏覽器、也能一起匯出到 bank.js
function toDataURL(f){return new Promise((ok,no)=>{
  const url=URL.createObjectURL(f),im=new Image();
  im.onload=()=>{const k=Math.min(1,1000/im.width),c=document.createElement('canvas');
    c.width=Math.round(im.width*k)||1000;c.height=Math.round(im.height*k)||600;
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
    URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',.85))};
  im.onerror=()=>no(f.name);im.src=url})}
// 解開 zip（只支援一般的「儲存」與 Deflate 壓縮）
async function unzip(file){
  const buf=await file.arrayBuffer(),v=new DataView(buf);
  let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw 0;
  let p=v.getUint32(e+16,true);const out=[];
  for(let n=v.getUint16(e+10,true);n>0;n--){
    const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),off=v.getUint32(p+42,true);
    const raw=new Uint8Array(buf,p+46,nl);let path;
    try{path=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch(x){path=new TextDecoder('big5').decode(raw)}
    p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true);
    const name=path.split('/').pop();
    if(!name||name.startsWith('._')||path.startsWith('__MACOSX')||!/\.(md|txt|png|jpe?g|gif|webp|bmp|svg)$/i.test(name))continue;
    let blob=new Blob([new Uint8Array(buf,off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true),size)]);
    if(method===8)blob=await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    else if(method!==0)throw 0;
    out.push(new File([blob],name,{type:/\.svg$/i.test(name)?'image/svg+xml':''}));
  }
  return out;
}
async function importFiles(el){
  const files=[];
  for(const f of el.files){
    if(!/\.zip$/i.test(f.name)){files.push(f);continue}
    try{files.push(...await unzip(f))}catch(x){alert('無法解開 '+f.name+'（請用一般、不加密的 zip）')}
  }
  el.value='';
  const banks=files.filter(f=>/\.(md|txt)$/i.test(f.name)),imgs={};
  if(!banks.length){alert('請把題庫檔（.md 或 .txt）和圖片一起選取');return}
  for(const f of files.filter(f=>!banks.includes(f)))try{imgs[f.name.toLowerCase()]=await toDataURL(f)}catch(e){alert('讀不到圖片：'+f.name)}
  for(const f of banks){
    const md=(await f.text()).replace(/(!\[[^\]]*\]\()((?:[^()]|\([^()]*\))+)(\))/g,(m,a,path,z)=>{
      let n=path.trim().split(/[\/\\]/).pop();try{n=decodeURIComponent(n)}catch(e){}
      const d=imgs[n.toLowerCase()];return d?a+d+z:m});
    addBank(f.name.replace(/\.(md|txt)$/i,''),md);
  }
}
function removeBank(i){const b=allBanks()[i];if(!confirm(`刪除「${b.name}」？（作答紀錄會保留）`))return;custom=custom.filter(c=>c!==b);save('banks',custom);useBank(bank.name);bankPage()}
function exportBankJs(){download('bank.js','window.QUIZ_BANKS = '+JSON.stringify(allBanks(),null,1)+';\n')}
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
// 點圖片放大
document.addEventListener('click',e=>{
  if(e.target.id==='zoom'){e.target.remove();return}
  if(e.target.tagName!=='IMG'||e.target.closest('button:not([data-static])'))return;
  const z=document.createElement('div');z.id='zoom';z.style.backgroundImage=`url("${e.target.src}")`;document.body.append(z);
});
const TEMPLATE=`## 第一章：章節名稱

**01.** 單選題題目？ \`[出處，可省略]\`
- (A) 選項一
- (B) 選項二
- (C) 選項三
- (D) 選項四
> **答案：(B)** *(註：解析寫這裡，可省略)*

**02.** 複選題題目？
- (A) 選項一
- (B) 選項二
- (C) 選項三
> **答案：(A)(C)**

**03.** 下列敘述正確選「是」，錯誤選「否」。
- (A) 第一個敘述 → **是**
- (B) 第二個敘述 → **否**

**04.** 請將描述與答案做配對：
- **TCP**：連線導向
- **UDP**：非連線導向

**05.** 填充題題目？
> **答案：正確答案**

**06.** 看圖題：圖中是哪一種網路拓樸？
![拓樸圖](q06.png)
- (A) 星形
- (B) 環狀
> **答案：(A)**
`;

/* ---------- 啟動 ---------- */
function theme(toggle){let d=load('dark',true);if(toggle){d=!d;save('dark',d)}document.body.classList.toggle('dark',d)}
theme();useBank(load('current',''));home();
