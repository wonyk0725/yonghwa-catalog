// 카카오 선물하기 컬러별 품절 여부 조회 (gift.kakao.com 페이지에서 실행)
// 사용: window.__PK=[[s번호, 카카오상품번호],...]; 이 파일 내용 실행 → window.__runK() 시작(백그라운드)
// 진행: window.__stK = {done,total,phase}; 결과 꺼내기: window.__txtK() → "#s번호 컬러 1|컬러 0..." (1=구매가능, 0=품절, X=판매종료 확인, E=조회 실패)
// 실패한 상품은 대기 시간을 2배로 늘려 한 번 더 조회한다(phase 'retry').
(()=>{
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,ms=3000,step=80)=>{const t=Date.now();let v;while(!(v=fn())&&Date.now()-t<ms)await sl(step);return v};
const clean=t=>String(t).replace(/(\d{2}-)?\d{4,5}-\d{3,6}/g,'').replace(/^\d+(\.\d+)?(ml|L)\s+/,'').replace(/\s+/g,' ').trim();
async function one(id,k=1){
  const f=document.createElement('iframe');f.style.cssText='position:fixed;left:0;top:0;width:1200px;height:1400px;opacity:0.01;z-index:-1;border:0';
  f.src='/product/'+id;document.body.appendChild(f);await new Promise(r=>{f.onload=r;setTimeout(r,15000*k)});
  try{const d=f.contentDocument;
    const b=await until(()=>[...d.querySelectorAll('button')].find(x=>/옵션 선택/.test(x.innerText)),8000*k,150);
    if(b&&!/선택옵션/.test(d.body.innerText)){b.click();await until(()=>/선택옵션/.test(d.body.innerText),2000*k)}
    const t=d.body.innerText,s=t.indexOf('선택옵션');if(s<0)return /판매가 종료되었어요|판매가 종료된/.test(t)?'X':'E';
    const L=t.slice(s,s+3000).split('1회 구매')[0].split('\n').slice(1).map(x=>x.trim()).filter(Boolean),r={};
    L.forEach((l,i)=>{if(l==='품절'||/문구|옵션 선택/.test(l))return;const n=clean(l);if(n)r[n]=L[i+1]==='품절'?0:1});return Object.keys(r).length?r:'E'}
  finally{f.remove()}}
window.__runK=async(conc=4)=>{const P=window.__PK||[];window.__RK={};window.__stK={phase:'run',done:0,total:P.length,t:Date.now()};
  let i=0;await Promise.all(Array.from({length:conc},async()=>{while(i<P.length){const [no,id]=P[i++];try{window.__RK[no]=await one(id)}catch(e){window.__RK[no]='E'}window.__stK.done++}}));
  const bad=P.filter(([no])=>window.__RK[no]==='E');Object.assign(window.__stK,{phase:'retry',done:0,total:bad.length});
  let j=0;await Promise.all(Array.from({length:2},async()=>{while(j<bad.length){const [no,id]=bad[j++];await sl(1000);try{window.__RK[no]=await one(id,2)}catch(e){window.__RK[no]='E'}window.__stK.done++}}));
  window.__stK.phase='done';window.__stK.sec=Math.round((Date.now()-window.__stK.t)/1000)};
window.__txtK=()=>Object.entries(window.__RK||{}).map(([no,r])=>'#'+no+' '+(r==='X'?'X':(!r||r==='E')?'E':Object.entries(r).map(([n,v])=>n+' '+v).join('|'))).join('\n');
})();
