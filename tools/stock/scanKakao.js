// 카카오 선물하기 컬러별 품절 여부 조회 (gift.kakao.com 페이지에서 실행)
// 사용: window.__PK=[[s번호, 카카오상품번호],...]; 이 파일 내용 실행 → window.__runK() 시작(백그라운드)
// 진행: window.__stK = {done,total,phase}; 결과 꺼내기: window.__txtK() → "#s번호 컬러 1|컬러 0..." (1=구매가능, 0=품절)
(()=>{
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,ms=3000,step=80)=>{const t=Date.now();let v;while(!(v=fn())&&Date.now()-t<ms)await sl(step);return v};
const clean=t=>String(t).replace(/(\d{2}-)?\d{4,5}-\d{3,6}/g,'').replace(/^\d+(\.\d+)?(ml|L)\s+/,'').replace(/\s+/g,' ').trim();
async function one(id){
  const f=document.createElement('iframe');f.style.cssText='position:fixed;left:0;top:0;width:1200px;height:1400px;opacity:0.01;z-index:-1;border:0';
  f.src='/product/'+id;document.body.appendChild(f);await new Promise(r=>{f.onload=r;setTimeout(r,15000)});
  try{const d=f.contentDocument;
    const b=await until(()=>[...d.querySelectorAll('button')].find(x=>/옵션 선택/.test(x.innerText)),8000,150);
    if(b&&!/선택옵션/.test(d.body.innerText)){b.click();await until(()=>/선택옵션/.test(d.body.innerText),2000)}
    const t=d.body.innerText,s=t.indexOf('선택옵션');if(s<0)return null;
    const L=t.slice(s,s+3000).split('1회 구매')[0].split('\n').slice(1).map(x=>x.trim()).filter(Boolean),r={};
    L.forEach((l,i)=>{if(l==='품절'||/문구|옵션 선택/.test(l))return;const n=clean(l);if(n)r[n]=L[i+1]==='품절'?0:1});return r}
  finally{f.remove()}}
window.__runK=async(conc=4)=>{const P=window.__PK||[];window.__RK={};window.__stK={phase:'run',done:0,total:P.length,t:Date.now()};
  let i=0;await Promise.all(Array.from({length:conc},async()=>{while(i<P.length){const [no,id]=P[i++];try{window.__RK[no]=await one(id)}catch(e){window.__RK[no]=null}window.__stK.done++}}));
  window.__stK.phase='done';window.__stK.sec=Math.round((Date.now()-window.__stK.t)/1000)};
window.__txtK=()=>Object.entries(window.__RK||{}).map(([no,r])=>'#'+no+' '+(!r?'X':Object.entries(r).map(([n,v])=>n+' '+v).join('|'))).join('\n');
})();
