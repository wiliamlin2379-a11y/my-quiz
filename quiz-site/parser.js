// 把題庫 Markdown 轉成題目物件
function parseBank(md){
  const qs=[],warn=[],seen={};let chap='未分章',q=null;
  const clean=s=>s.replace(/\*\*/g,'').replace(/`/g,'').trim();
  const noteRe=/\*?[（(]註[：:]([\s\S]*?)[）)]\*?\s*$/;
  function takeNote(s,label){const m=s.match(noteRe);if(!m)return s;q.notes.push((label?label+'：':'')+m[1]);return s.slice(0,m.index).trim()}
  function finish(){
    if(!q)return;const c=q;
    if(c.tf.length){c.type='tf';}
    else if(c.options.length){
      c.type='choice';
      c.answer=[...new Set((c.raw.match(/[A-H]/g)||[]))].map(l=>c.options.findIndex(o=>o.k===l));
      if(!c.answer.length||c.answer.includes(-1)){warn.push(`${c.chap} 第 ${c.no} 題：找不到正確答案，已略過`);q=null;return}
    }else if(c.raw){c.type='fill';c.answer=c.raw}
    else if(c.pairs.length){c.type='match'}
    else{warn.push(`${c.chap} 第 ${c.no} 題：格式無法辨識，已略過`);q=null;return}
    const key=c.chap+c.stem+JSON.stringify([c.options,c.tf,c.pairs]);
    let h=0;for(const ch of key)h=(h*31+ch.codePointAt(0))|0;
    seen[h]=(seen[h]||0)+1;c.id=h+'_'+seen[h];qs.push(c);q=null;
  }
  for(const line of md.replace(/\r/g,'').split('\n')){
    const t=line.trim();let m;
    if((m=t.match(/^##\s+(.+)/))){finish();chap=clean(m[1]).replace(/[（(][^（）()]*(題|頁碼)[^（）()]*[）)]\s*$/,'');continue}
    if(t.startsWith('#')||t==='---'){finish();continue}
    if((m=t.match(/^\*\*(\d+)[.、]\*\*\s*(.*)/))){
      finish();let stem=m[2],tag='';
      const tm=stem.match(/`\[([^\]]*)\]`\s*$/);if(tm){tag=tm[1];stem=stem.slice(0,tm.index)}
      q={no:+m[1],chap,tag,stem:stem.trim(),options:[],tf:[],pairs:[],notes:[],raw:''};continue}
    if(!q||!t)continue;
    if((m=t.match(/^(?:[>-]\s*)?\*\*答案[：:]\s*(.*?)\*\*\s*(.*)$/))){q.raw=m[1].trim();if(m[2])takeNote(m[2]);continue}
    if((m=t.match(/^-\s*(?:\(([A-H])\)\s*)?(.*?)\s*→\s*\*\*(是|否)\*\*\s*(.*)$/))){
      q.tf.push({t:m[2],a:m[3]});if(m[4])q.notes.push((m[1]?'('+m[1]+')：':'')+m[4].replace(/^\*?[（(](?:註[：:])?/,'').replace(/[）)]\*?$/,''));continue}
    if(/^(-\s*)?\([A-H]\)/.test(t)){
      const s=t.replace(/^-\s*/,''),re=/\(([A-H])\)/g,marks=[];let x;
      let next=String.fromCharCode(65+q.options.length);
      while((x=re.exec(s)))if(x[1]===next){marks.push(x);next=String.fromCharCode(next.charCodeAt(0)+1)}
      marks.forEach((k,i)=>{const body=s.slice(k.index+3,i+1<marks.length?marks[i+1].index:s.length).trim();
        q.options.push({k:k[1],t:takeNote(body,'('+k[1]+')')})});continue}
    if((m=(t.match(/^-\s*(.+?)\s*↔\s*(.+)$/)||t.match(/^-\s*(.+?)[：:]\s*(.+)$/)))){q.pairs.push({k:clean(m[1]),v:clean(takeNote(m[2]))});continue}
    if(!t.startsWith('>')&&!t.startsWith('-'))q.stem+='\n'+t;
  }
  finish();return{qs,warn};
}
if(typeof module!=='undefined')module.exports=parseBank;
