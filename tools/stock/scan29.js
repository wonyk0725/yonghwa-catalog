// 29CM 컬러별 판매상태 + 최대 구매가능 수량 조회 (www.29cm.co.kr 페이지에서 실행)
// 사용: window.__P29=[상품번호...]; 이 파일 내용 실행 → window.__run29() 시작(백그라운드)
// 진행: window.__st29 = {phase, done, total, t}, 결과는 localStorage '__s29' 에 계속 저장
// 결과 꺼내기: window.__txt29() → "#상품번호 컬러 수량|컬러 수량..." (0=품절, X=판매종료 확인, E=조회 실패)
// 실패한 상품은 대기 시간을 2배로 늘려 한 번 더 조회한다(phase 'retry').
(()=>{
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,ms=3000,step=60)=>{const t=Date.now();let v;while(!(v=fn())&&Date.now()-t<ms)await sl(step);return v};
const load=()=>{try{return JSON.parse(localStorage.getItem('__s29')||'{}')}catch{return {}}};
const save=S=>localStorage.setItem('__s29',JSON.stringify(S));
const clean=t=>String(t).replace(/\(\+[\d,]+원\)/g,'').replace(/(\d{2}-)?\d{4,5}-\d{3,6}/g,'').replace(/\s+/g,' ').trim();
// 1단계: 상품 페이지 데이터에서 옵션별 품절 여부 (클릭 없음)
async function status(pid){
  const r=await fetch('/products/'+pid);if(/discontinued/.test(r.url))return null;
  if(!r.ok)throw new Error('HTTP '+r.status);
  const h=await r.text();const st={};
  for(const m of h.matchAll(/isSoldOut\\?":(true|false)[^{}]{0,160}?optionItemValue\\?":\\?"([^"\\]+)/g)){const n=clean(m[2]);if(!(n in st))st[n]=m[1]==='true'}
  if(!Object.keys(st).length)throw new Error('옵션 정보 없음');
  return st}
// 2단계: iframe 에서 옵션 선택 → 수량 9999 입력 → 경고창의 최대 수량 읽기
async function qty(pid,want,k=1){
  const f=document.createElement('iframe');f.style.cssText='position:fixed;left:0;top:0;width:1400px;height:1600px;opacity:0.01;z-index:-1;border:0';
  f.src='/products/'+pid;document.body.appendChild(f);
  await new Promise(r=>{f.onload=r;setTimeout(r,15000*k)});
  const doc=f.contentDocument,win=f.contentWindow,out={};
  try{
    const B=()=>[...doc.querySelectorAll('button')];
    const sel=()=>B().find(e=>(e.innerText||'').trim()==='선택'&&e.className.includes('rounded-md'));
    const s0=await until(sel,12000*k,200);if(!s0)return out;
    const box=s0.parentElement.parentElement;
    const items=()=>[...box.querySelectorAll('li[data-ruler=OptionItem] button')];
    const open=async()=>{if(!items().some(b=>!b.disabled&&b.offsetParent)){sel().click();await until(()=>items().some(b=>!b.disabled),2000*k)}};
    const okBtn=()=>B().find(x=>x.innerText.trim()==='확인'&&x.offsetParent);
    const set=Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,'value').set;
    const msgs=()=>[...doc.body.innerText.matchAll(/옵션은\s*최대\s*([\d,]+)\s*개/g)].length;
    for(const b0 of (await open(),items())){
      const raw=b0.innerText.trim().replace(/\n/g,' '),n=clean(raw);
      if(b0.disabled||!want.has(n)||n in out)continue;
      await open();const b=items().find(x=>x.innerText.trim().replace(/\n/g,' ')===raw);if(!b)continue;
      const nIn=doc.querySelectorAll('input.h-36,input[class*="h-36"]').length;
      b.click();
      const inp=await until(()=>{const a=[...doc.querySelectorAll('input')].filter(i=>/h-36/.test(i.className));return a.length>nIn&&a[a.length-1]},2500*k);
      if(!inp){out[n]=-1;continue}
      const before=msgs();
      inp.focus();set.call(inp,'9999');inp.dispatchEvent(new win.Event('input',{bubbles:true}));inp.dispatchEvent(new win.Event('change',{bubbles:true}));inp.dispatchEvent(new win.FocusEvent('focusout',{bubbles:true}));inp.blur();
      const got=await until(()=>msgs()>before||okBtn(),1500*k);
      const all=[...doc.body.innerText.matchAll(/옵션은\s*최대\s*([\d,]+)\s*개/g)];
      out[n]=all.length>before?+all[all.length-1][1].replace(/,/g,''):(+inp.value>=9999?9999:-2);
      const ok=okBtn();if(ok){ok.click();await until(()=>!okBtn(),1000*k)}
    }
  }finally{f.remove()}
  return out}
window.__run29=async(conc=3)=>{
  const P=[...new Set(window.__P29||[])],S=load();window.__st29={phase:'status',done:0,total:P.length,t:Date.now()};
  await Promise.all(Array.from({length:5},async(_,w)=>{for(let i=w;i<P.length;i+=5){const p=P[i];if(S[p]&&S[p].st!==undefined){window.__st29.done++;continue}
    try{S[p]={st:await status(p),q:{}}}catch(e){S[p]={st:null,err:String(e),q:{}}}save(S);window.__st29.done++}}));
  const todo=P.filter(p=>S[p].st&&Object.values(S[p].st).some(v=>!v)&&!S[p].qdone);
  Object.assign(window.__st29,{phase:'qty',done:0,total:todo.length});
  let i=0;await Promise.all(Array.from({length:conc},async()=>{while(i<todo.length){const p=todo[i++];
    const want=new Set(Object.entries(S[p].st).filter(([,v])=>!v).map(([n])=>n));
    try{S[p].q=await qty(p,want)}catch(e){S[p].qerr=String(e)}S[p].qdone=1;save(S);window.__st29.done++}}));
  // 재조회: 상태 조회 실패 → 다시, 수량을 못 읽은 컬러 → 대기 2배로 다시
  const got=(q,n)=>Object.entries(q||{}).some(([x,v])=>v>0&&(x===n||x.startsWith(n)||n.startsWith(x)));
  const lack=p=>Object.entries(S[p].st).filter(([n,v])=>!v&&!got(S[p].q,n)).map(([n])=>n);
  const bad=P.filter(p=>S[p].err),miss=P.filter(p=>S[p].st&&lack(p).length);
  Object.assign(window.__st29,{phase:'retry',done:0,total:bad.length+miss.length});
  for(const p of bad){await sl(1500);try{S[p]={st:await status(p),q:{}};const want=new Set(Object.entries(S[p].st||{}).filter(([,v])=>!v).map(([n])=>n));if(want.size)S[p].q=await qty(p,want,2);S[p].qdone=1}catch(e){S[p]={st:null,err:String(e),q:{}}}save(S);window.__st29.done++}
  for(const p of miss){const want=new Set(lack(p));
    try{Object.assign(S[p].q,await qty(p,want,2))}catch(e){S[p].qerr=String(e)}save(S);window.__st29.done++}
  window.__st29.phase='done';window.__st29.sec=Math.round((Date.now()-window.__st29.t)/1000)};
window.__txt29=()=>{const S=load();return Object.entries(S).map(([p,v])=>{if(v.err)return '#'+p+' E';if(!v.st)return '#'+p+' X';const q=v.q||{},r={};
  for(const [n,so] of Object.entries(v.st)){if(so){r[n]=0;continue}if(q[n]!=null){r[n]=q[n];continue}const k=Object.keys(q).find(x=>x.startsWith(n)||n.startsWith(x));if(k)r[k]=q[k];else r[n]=-3}
  for(const [n,x] of Object.entries(q))if(!(n in r))r[n]=x;
  return '#'+p+' '+Object.entries(r).map(([n,x])=>n+' '+x).join('|')}).join('\n')};
window.__reset29=()=>localStorage.removeItem('__s29');
})();
