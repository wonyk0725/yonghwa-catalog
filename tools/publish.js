// 관리자 상품리스트(claude.ai 아티팩트) HTML에서 공개용 index.html을 만들고, 필요한 사진 목록을 확인한다.
// 사용: node tools/publish.js <아티팩트 HTML 경로> <저장소 경로>
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{
  const [src,repo]=process.argv.slice(2);
  if(!src||!repo){console.error('usage: node tools/publish.js <artifact.html> <repo>');process.exit(2)}
  const html=fs.readFileSync(src,'utf8');
  const b=await chromium.launch();const p=await b.newPage();
  await p.route('**/*',r=>r.request().url()==='http://local.test/'?r.fulfill({body:html,contentType:'text/html; charset=utf-8'}):r.abort());
  await p.goto('http://local.test/');
  await p.waitForFunction(()=>typeof window.__buildPublicDoc==='function',null,{timeout:30000});
  const doc=await p.evaluate(()=>window.__buildPublicDoc());
  const ids=await p.evaluate(()=>window.__publicImgIds());
  await b.close();
  if(!doc.includes('id="catalog"')||doc.length<50000){console.error('공개 문서 생성 실패');process.exit(1)}
  const m=doc.match(/<script type="application\/json" id="catalog">([\s\S]*?)<\/script>/);const data=JSON.parse(m[1]);
  // 관리자 전용 값이 섞이지 않았는지 마지막으로 확인
  if(doc.includes('rate:85')){console.error('관리자 기준값 포함 의심');process.exit(1)}
  for(const bad of ['supplyBase','myPending','"hidden":true','"manual"','"src"']){if(m[1].includes(bad)){console.error('관리자 정보 포함 의심: '+bad);process.exit(1)}}
  fs.writeFileSync(path.join(repo,'index.html'),doc);
  const imgDir=path.join(repo,'img');fs.mkdirSync(imgDir,{recursive:true});
  const have=new Set(fs.readdirSync(imgDir).filter(f=>f.endsWith('.jpg')).map(f=>f.slice(0,-4)));
  const missing=ids.filter(i=>!have.has(i)),unused=[...have].filter(i=>!ids.includes(i));
  fs.writeFileSync(path.join(repo,'.publish-missing.json'),JSON.stringify(missing));
  console.log(JSON.stringify({products:data.products.length,images:ids.length,missing:missing.length,unused}));
})().catch(e=>{console.error(e);process.exit(1)});
