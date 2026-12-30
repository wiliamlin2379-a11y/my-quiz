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
}
const persist=()=>bank&&save('d:'+bank.name,data);
const chapters=()=>[...new Set(QS.map(q=>q.chap))];
const byId=ids=>QS.filter(q=>ids[q.id]);

/* ---------- 導覽 ---------- */
function go(p){
  if(S&&!S.done){if(!confirm('要放棄目前這次測驗嗎？'))return}
  clearInterval(timer);S=null;scrollTo(0,0);
  ({home,history:historyPage,wrong:wrongPage,all:overview,banks:bankPage})[p]();
}

function home(){
  if(!QS.length){bankPage();return}
  const h=data.history,avg=h.length?Math.round(h.reduce((a,x)=>a+x.score,0)/h.length)+' 分':'--';
  const pool=QS.filter(q=>sel.has(q.chap)).length;
  const radio=(k,v,l)=>`<button class="${cfg[k]===v?'on':''}" onclick="setCfg('${k}',${JSON.stringify(v).replace(/"/g,"'")})">${l}</button>`;
  app.innerHTML=`
  <div class="card"><div class="row"><b>目前題庫</b><select id="bk">${allBanks().map(b=>`<option ${b.name===bank.name?'selected':''}>${esc(b.name)}</option>`).join('')}</select>
  <span class="mut">共 ${QS.length} 題</span><button onclick="go('banks')">更換／匯入題庫</button></div></div>
  <div class="stats"><div class="card"><big>${h.length}</big>累積測驗次數</div><div class="card"><big>${avg}</big>歷史平均分數</div><div class="card"><big>${byId(data.wrong).length}</big>待複習錯題</div></div>
  <div class="card"><h2>1. 出題模式</h2><div class="row">${radio('mode','30','隨機 30 題')}${radio('mode','n','自訂題數')}${radio('mode','all','全部隨機')}
  ${cfg.mode==='n'?`<input type="number" id="cnt" min="1" value="${cfg.count}" style="width:100px"> 題`:''}</div></div>
  <div class="card"><h2>2. 章節範圍</h2><div class="row"><button onclick="pick(true)">全選</button><button onclick="pick(false)">全不選</button><span class="mut">已選 ${pool} 題</span></div>
  ${chapters().map((c,i)=>`<button class="opt ${sel.has(c)?'on':''}" onclick="toggleChap(${i})">${sel.has(c)?'☑':'☐'} ${esc(c)} <span class="mut">(${QS.filter(q=>q.chap===c).length})</span></button>`).join('')}</div>
  <div class="card"><h2>3. 計時與設定</h2>
  <div class="row">時間 ${radio('limit',0,'正數計時')}${[15,30,45,60].map(n=>radio('limit',n,n+' 分')).join('')}</div>
  <div class="row">版面 ${radio('view','one','單題')}${radio('view','list','整卷')}</div>
  <div class="row">選項打亂 ${radio('shuffle',true,'開')}${radio('shuffle',false,'關')}</div>
  <div class="row">批改 ${radio('instant',true,'逐題看答案')}${radio('instant',false,'交卷後批改')}</div></div>
  <div class="row"><button class="pri" onclick="startRandom()" ${pool?'':'disabled'}>開始刷題</button>
  <button onclick="start(shuffle(byId(data.wrong)))" ${byId(data.wrong).length?'':'disabled'}>重練錯題</button>
  <button onclick="start(shuffle(byId(data.star)))" ${byId(data.star).length?'':'disabled'}>★ 複習星號題 (${byId(data.star).length})</button></div>
  <p class="mut">成績、錯題與星號只存在這台裝置的瀏覽器。快捷鍵：A–H 或 1–8 選答、← → 換題、F 標星號。</p>`;
  $('#bk').onchange=e=>{useBank(e.target.value);view.chap='';view.key='';home()};
  const c=$('#cnt');if(c)c.onchange=()=>{cfg.count=Math.max(1,+c.value||1);save('cfg',cfg)};
}
function setCfg(k,v){cfg[k]=v;save('cfg',cfg);home()}
function pick(all){sel=new Set(all?chapters():[]);home()}
function toggleChap(i){const c=chapters()[i];sel.has(c)?sel.delete(c):sel.add(c);home()}
function startRandom(){
  const pool=shuffle(QS.filter(q=>sel.has(q.chap)));
  const c=$('#cnt');if(c)cfg.count=Math.max(1,+c.value||1);
  start(cfg.mode==='all'?pool:pool.slice(0,cfg.mode==='30'?30:cfg.count));
}

/* ---------- 作答 ---------- */
function start(list){
  if(!list.length)return;clearInterval(timer);
  S={qs:list,i:0,ans:list.map(()=>({})),lock:list.map(()=>false),sec:0,paused:false,done:false,
     order:list.map(q=>{const a=(q.options||[]).map((_,i)=>i);return cfg.shuffle?shuffle(a):a}),
     choices:list.map(q=>q.type==='match'?shuffle([...new Set(q.pairs.map(p=>p.v))]):[]),limit:cfg.limit*60,filter:'all'};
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
function qHTML(n){
  const q=S.qs[n],a=S.ans[n],show=S.done||S.lock[n],dis=show?'disabled':'';
  let h=`<div class="card" id="q${n}"><div class="row"><b>第 ${n+1} 題</b><span class="mut">${esc(q.chap)}・原第 ${q.no} 題 ${esc(q.tag)}</span>
  <button style="margin-left:auto" onclick="star(${n})">${data.star[q.id]?'★':'☆'}</button></div><p>${fmt(q.stem)}${q.type==='choice'&&multi(q)?` <b>（複選 ${q.answer.length} 項）</b>`:''}</p>`;
  if(q.type==='choice')S.order[n].forEach((oi,pos)=>{
    const on=a.pick?.includes(oi),cls=show?(q.answer.includes(oi)?'right':on?'wrong':''):(on?'on':'');
    h+=`<button class="opt ${cls}" ${dis} onclick="choose(${n},${oi})">(${'ABCDEFGH'[pos]}) ${fmt(q.options[oi].t)}${show&&on?' ← 你的答案':''}</button>`});
  else if(q.type==='fill')h+=`<input style="width:100%" ${dis} value="${esc(a.text||'')}" placeholder="輸入答案" oninput="S.ans[${n}].text=this.value" onchange="render()">`;
  else (q.type==='tf'?q.tf:q.pairs).forEach((p,i)=>{
    const right=q.type==='tf'?p.a:p.v,cls=show?(a[i]===right?'right':'wrong'):'';
    h+=`<div class="sub">${fmt(q.type==='tf'?p.t:p.k)}<div class="row">`;
    if(q.type==='tf')h+=['是','否'].map(v=>`<button class="${a[i]===v?(cls||'on'):''}" ${dis} onclick="setPart(${n},${i},'${v}')">${v}</button>`).join('');
    else h+=`<select class="${cls}" ${dis} onchange="setPart(${n},${i},this.value)"><option value="">請選擇…</option>${S.choices[n].map(v=>`<option value="${esc(v)}" ${a[i]===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
    h+=(show&&a[i]!==right?`<span>正解：<b>${esc(right)}</b></span>`:'')+'</div></div>'});
  if(!show&&cfg.instant&&!(q.type==='choice'&&!multi(q)))h+=`<button class="pri" onclick="lockQ(${n})">確認答案</button>`;
  if(show)h+=explain(q,S.order[n],correct(q,a));
  return h+'</div>';
}
function explain(q,order,ok){
  let h='<div class="explain">';
  if(ok!==undefined)h+=`<b>${ok?'✅ 答對':'❌ 答錯／未完成'}</b><br>`;
  if(q.type==='choice')h+='正確答案：'+q.answer.map(i=>`(${'ABCDEFGH'[order.indexOf(i)]}) ${fmt(q.options[i].t)}`).join('、');
  if(q.type==='fill')h+='參考答案：'+fmt(q.answer);
  if(q.notes.length){
    // 選項打亂時，把備註裡的原始代號換成畫面上的代號
    h+='<br>註：'+q.notes.map(n=>fmt(n.replace(/^\(([A-H])\)/,(m,l)=>{const i=(q.options||[]).findIndex(o=>o.k===l);return i<0?m:'('+'ABCDEFGH'[order.indexOf(i)]+')'})
      .replace(/原題.*$/,x=>order.some((o,p)=>o!==p)?x+'（此處代號為題庫原始順序）':x))).join('<br>註：');
  }
  return h+'</div>';
}
function choose(n,oi){
  const q=S.qs[n],a=S.ans[n];
  if(multi(q)){const s=new Set(a.pick||[]);s.has(oi)?s.delete(oi):s.add(oi);a.pick=[...s]}
  else{a.pick=[oi];if(cfg.instant)S.lock[n]=true}
  render();
}
function setPart(n,i,v){S.ans[n][i]=v;render()}
function lockQ(n){if(!answered(S.qs[n],S.ans[n])){alert('這題還沒答完');return}S.lock[n]=true;render()}
function star(n){const id=S.qs[n].id;data.star[id]?delete data.star[id]:data.star[id]=1;persist();S.done?results():render()}
function jump(i){S.i=i;render();if(cfg.view==='list')$('#q'+i).scrollIntoView({behavior:'smooth',block:'center'})}
function render(){
  if(S.paused){app.innerHTML=`<div class="card"><h2>測驗已暫停</h2><button class="pri" onclick="S.paused=false;render()">繼續作答</button></div>`;return}
  const done=S.qs.filter((q,i)=>answered(q,S.ans[i])).length;
  app.innerHTML=`<div class="row"><b>已作答 ${done} / ${S.qs.length}</b><span id="time">${clock()}</span>
  <button onclick="S.paused=true;render()">暫停</button><button onclick="setView()">切換${cfg.view==='one'?'整卷':'單題'}</button>
  <button class="pri" onclick="submit()">交卷</button><button onclick="go('home')">離開</button></div>
  <div class="bar"><i style="width:${done/S.qs.length*100}%"></i></div><br>
  ${cfg.view==='one'?qHTML(S.i)+`<div class="row"><button onclick="jump(${S.i-1})" ${S.i?'':'disabled'}>← 上一題</button><button onclick="jump(${S.i+1})" ${S.i<S.qs.length-1?'':'disabled'}>下一題 →</button></div>`:S.qs.map((_,i)=>qHTML(i)).join('')}
  <div class="card"><h2>答題卡</h2><div class="sheet">${S.qs.map((q,i)=>`<button class="${answered(q,S.ans[i])?'done':''} ${data.star[q.id]?'star':''} ${cfg.view==='one'&&i===S.i?'on':''}" onclick="jump(${i})">${i+1}</button>`).join('')}</div></div>`;
}
function setView(){cfg.view=cfg.view==='one'?'list':'one';save('cfg',cfg);render()}
function submit(force){
  const left=S.qs.filter((q,i)=>!answered(q,S.ans[i])).length;
  if(!force&&!confirm(left?`還有 ${left} 題未作答，確定交卷？`:'確定交卷並批改？'))return;
  clearInterval(timer);S.done=true;S.paused=false;
  let ok=0;S.qs.forEach((q,i)=>{if(correct(q,S.ans[i]))ok++;else{const w=data.wrong[q.id]||{n:0};data.wrong[q.id]={n:w.n+1,t:Date.now()}}});
  data.history.push({t:Date.now(),score:Math.round(ok/S.qs.length*100),ok,total:S.qs.length,sec:S.sec});persist();
  results();scrollTo(0,0);
}
function results(){
  const r=S.qs.map((q,i)=>correct(q,S.ans[i])),ok=r.filter(Boolean).length,score=Math.round(ok/S.qs.length*100);
  const blank=S.qs.filter((q,i)=>!answered(q,S.ans[i])).length;
  const grade=score>=90?'A・表現優異':score>=80?'B・很不錯':score>=60?'C・及格':'D・再加油';
  const chap={};S.qs.forEach((q,i)=>{const c=chap[q.chap]||=[0,0];c[0]+=r[i];c[1]++});
  const f=S.filter,show=i=>f==='all'||(f==='wrong'&&!r[i])||(f==='right'&&r[i])||(f==='star'&&data.star[S.qs[i].id]);
  app.innerHTML=`<div class="card" style="text-align:center"><div class="stats"><div><big>${score}</big>分</div><div><big>${ok}/${S.qs.length}</big>答對</div><div><big>${mmss(S.sec)}</big>用時</div></div>
  <p>${grade}　答錯 ${S.qs.length-ok-blank}・未作答 ${blank}・平均每題 ${Math.round(S.sec/S.qs.length)} 秒</p></div>
  <div class="row"><button onclick="start(S.qs.filter((q,i)=>!correct(q,S.ans[i])))" ${ok<S.qs.length?'':'disabled'}>只重測本次錯題</button>
  <button onclick="start(shuffle(S.qs))">同一批題目再刷一次</button><button onclick="go('home')">回首頁</button><button onclick="go('history')">歷史紀錄</button></div>
  <div class="card"><h2>各章正確率</h2>${Object.entries(chap).map(([c,[a,b]])=>`<div>${esc(c)} <span class="mut">${a}/${b}</span><div class="bar"><i style="width:${a/b*100}%"></i></div></div>`).join('')}</div>
  <div class="row">${[['all','全部'],['wrong','錯題／未答'],['right','答對'],['star','星號']].map(([k,l])=>`<button class="${f===k?'on':''}" onclick="S.filter='${k}';results()">${l}</button>`).join('')}</div>
  ${S.qs.map((_,i)=>show(i)?qHTML(i):'').join('')||'<p class="mut">沒有符合的題目</p>'}`;
}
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
const bankBar=page=>bank?`<div class="card"><div class="row"><b>目前題庫</b><select onchange="switchBank(this.selectedIndex,'${page}')">${allBanks().map(b=>`<option ${b.name===bank.name?'selected':''}>${esc(b.name)}</option>`).join('')}</select><span class="mut">共 ${QS.length} 題</span></div></div>`:'';
function switchBank(i,page){useBank(allBanks()[i].name);view.chap='';view.key='';({history:historyPage,wrong:wrongPage,all:overview})[page]()}
function historyPage(){
  const h=data.history,last=h.slice(-15),n=h.length;
  const pts=last.map((x,i)=>[30+i*(last.length>1?540/(last.length-1):0),110-x.score]);
  app.innerHTML=bankBar('history')+`<div class="stats"><div class="card"><big>${n}</big>測驗次數</div><div class="card"><big>${h.reduce((a,x)=>a+x.total,0)}</big>累積題數</div>
  <div class="card"><big>${n?Math.round(h.reduce((a,x)=>a+x.score,0)/n):'--'} / ${n?Math.max(...h.map(x=>x.score)):'--'}</big>平均／最高</div></div>
  <div class="card"><h2>最近 15 次分數</h2><p class="mut">累積作答時間 ${mmss(h.reduce((a,x)=>a+x.sec,0))}</p>
  <svg viewBox="0 0 600 130" width="100%">${[0,50,100].map(v=>`<line x1="30" x2="570" y1="${110-v}" y2="${110-v}" stroke="var(--line)"/><text x="0" y="${114-v}" font-size="11" fill="var(--mut)">${v}</text>`).join('')}
  <polyline fill="none" stroke="var(--pri)" stroke-width="2" points="${pts.join(' ')}"/>${pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--pri)"/>`).join('')}</svg></div>
  <div class="card">${[...h].reverse().map(x=>`<div class="sub">${new Date(x.t).toLocaleString('zh-TW')}　<b>${x.score} 分</b>（${x.ok}/${x.total}）${mmss(x.sec)}</div>`).join('')||'尚無紀錄'}</div>
  <div class="row"><button onclick="backup()">匯出備份</button><label>匯入備份 <input type="file" accept=".json" onchange="restore(this)"></label><button onclick="clearData('history')">清除紀錄</button></div>`;
}
function backup(){if(!bank)return;download(bank.name+'-備份.json',JSON.stringify(data))}
async function restore(el){
  try{const d=JSON.parse(await el.files[0].text());if(!Array.isArray(d.history))throw 0;
    if(!confirm('匯入後會覆蓋目前題庫的紀錄，確定？'))return;
    data=Object.assign({history:[],wrong:{},star:{}},d);persist();historyPage()}catch(e){alert('這不是有效的備份檔')}
}
function clearData(k){if(!confirm('確定清除？無法復原'))return;data[k]=k==='history'?[]:{};persist();k==='history'?historyPage():wrongPage()}
const view={chap:'',key:'',ans:true,sort:'n'};
function card(q,extra){
  let b='';
  if(q.type==='choice')b=q.options.map((o,i)=>`<div class="${view.ans&&q.answer.includes(i)?'right':''}">(${o.k}) ${fmt(o.t)}</div>`).join('');
  if(q.type==='tf')b=q.tf.map(s=>`<div class="sub">${fmt(s.t)} ${view.ans?'→ <b>'+s.a+'</b>':''}</div>`).join('');
  if(q.type==='match')b=q.pairs.map(p=>`<div class="sub">${fmt(p.k)} ${view.ans?'→ <b>'+fmt(p.v)+'</b>':''}</div>`).join('');
  return `<div class="card"><div class="mut">${esc(q.chap)}・第 ${q.no} 題 ${esc(q.tag)} ${extra||''}</div><p>${fmt(q.stem)}</p>${b}${view.ans?explain(q,(q.options||[]).map((_,i)=>i)):''}</div>`;
}
const filters=()=>`<div class="row"><select onchange="view.chap=this.value;redraw()"><option value="">全部章節</option>${chapters().map(c=>`<option ${view.chap===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
 <label><input type="checkbox" ${view.ans?'checked':''} onchange="view.ans=this.checked;redraw()"> 顯示答案與備註</label></div>`;
let redraw=()=>{};
function wrongPage(){
  redraw=wrongPage;
  const w=data.wrong,order={n:(a,b)=>w[b.id].n-w[a.id].n,t:(a,b)=>w[b.id].t-w[a.id].t,c:()=>0};
  const list=byId(w).filter(q=>!view.chap||q.chap===view.chap).sort(order[view.sort]);
  app.innerHTML=bankBar('wrong')+filters()+`<div class="row"><select onchange="view.sort=this.value;redraw()">${[['n','錯最多次'],['t','最近錯的'],['c','章節順序']].map(([v,l])=>`<option value="${v}" ${view.sort===v?'selected':''}>${l}</option>`).join('')}</select>
  <button class="pri" onclick="start(shuffle(byId(data.wrong).filter(q=>!view.chap||q.chap===view.chap)))" ${list.length?'':'disabled'}>複習錯題</button><button onclick="clearData('wrong')">清空錯題本</button></div>`
  +(list.map(q=>card(q,`・錯 ${w[q.id].n} 次`)).join('')||'<p class="mut">目前沒有錯題</p>');
}
function overview(){
  redraw=overview;
  app.innerHTML=bankBar('all')+filters()+`<input id="kw" style="width:100%" placeholder="搜尋關鍵字" value="${esc(view.key)}"><div id="list"></div>`;
  const draw=()=>{const k=view.key.toLowerCase();const l=QS.filter(q=>(!view.chap||q.chap===view.chap)&&JSON.stringify([q.stem,q.options,q.tf,q.pairs]).replace(/data:image[^)]*/g,'').toLowerCase().includes(k));
    $('#list').innerHTML=`<p class="mut">${l.length} 題</p>`+l.map(q=>card(q)).join('')};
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
  if(e.target.tagName!=='IMG'||e.target.closest('button'))return;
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
function theme(toggle){let d=load('dark',false);if(toggle){d=!d;save('dark',d)}document.body.classList.toggle('dark',d)}
theme();useBank(load('current',''));home();
