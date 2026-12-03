// 관리자 상품리스트(claude.ai 아티팩트) HTML에서 공개용 index.html을 만들고, 필요한 사진 목록을 확인한다.
// 사용: node tools/publish.js <아티팩트 HTML 경로> <저장소 경로> <catalog.json 경로>
//  catalog.json = 아티팩트 데이터베이스 admin/catalog 문서(상품리스트 원본). HTML 안의 상품 데이터는 예전 사본일 수 있어서 이것으로 바꿔 끼운다.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{
  const [src,repo,cat]=process.argv.slice(2);
  if(!src||!repo||!cat){console.error('usage: node tools/publish.js <artifact.html> <repo> <catalog.json>');process.exit(2)}
  let html=fs.readFileSync(src,'utf8');
  const cdoc=JSON.parse(fs.readFileSync(cat,'utf8')),cdata=cdoc.data||(cdoc.fields&&cdoc.fields.data);
  if(!cdata||!Array.isArray(cdata.products)){console.error('catalog.json에 상품 데이터(data.products)가 없어요');process.exit(1)}
  const re=/(<script type="application\/json" id="catalog">)([\s\S]*?)(<\/script>)/;if(!re.test(html)){console.error('HTML에서 상품 데이터 위치를 찾지 못했어요');process.exit(1)}
  const cjson=JSON.stringify(cdata).replace(/</g,'\\u003c');html=html.replace(re,(m0,a,b,c)=>a+cjson+c);
  const b=await chromium.launch();const p=await b.newPage();
  await p.route('**/*',r=>r.request().url()==='http://local.test/'?r.fulfill({body:html,contentType:'text/html; charset=utf-8'}):r.abort());
  await p.goto('http://local.test/');
  await p.waitForFunction(()=>typeof window.__buildPublicDoc==='function',null,{timeout:30000});
  const doc=await p.evaluate(()=>window.__buildPublicDoc());
  const ids=await p.evaluate(()=>window.__publicImgIds());
  const hash=await p.evaluate(()=>window.__pubHash?window.__pubHash():'');
  await b.close();
  if(!doc.includes('id="catalog"')||doc.length<50000){console.error('공개 문서 생성 실패');process.exit(1)}
  const m=doc.match(/<script type="application\/json" id="catalog">([\s\S]*?)<\/script>/);const data=JSON.parse(m[1]);
  // 관리자 전용 값이 섞이지 않았는지 마지막으로 확인
  if(doc.includes('rate:85')){console.error('관리자 기준값 포함 의심');process.exit(1)}
  if(/trig_[A-Za-z0-9]/.test(doc)){console.error('예약 작업 ID 포함 의심');process.exit(1)}
  for(const bad of ['supplyBase','myPending','"hidden":true','"manual"','"src"']){if(m[1].includes(bad)){console.error('관리자 정보 포함 의심: '+bad);process.exit(1)}}
  // 허용된 항목만 공개: 처음 보는 항목이 생기면 올리지 않고 멈춘다(관리자 정보가 새로 섞였을 가능성)
  const ALLOW={top:["opts","company","updatedAt","products","categories","brandOrder","notices"],
    company:["bankName","bankAcct","bankHolder","seal","name","person","phone","email","kakao","notice","ceo","bizNo","address","bizType","bizItem","quoteDays"],
    product:["id","brand","name","spec","list","supply","img","imgs","colors","laser","laserNote","print","printNote","note","cat","mat","no","ask","hidden","stockAt"]};
  const extra=[...Object.keys(data).filter(k=>!ALLOW.top.includes(k)).map(k=>'최상위.'+k),...Object.keys(data.company||{}).filter(k=>!ALLOW.company.includes(k)).map(k=>'회사.'+k),
    ...[...new Set(data.products.flatMap(p=>Object.keys(p)))].filter(k=>!ALLOW.product.includes(k)).map(k=>'상품.'+k)];
  if(extra.length){console.error('허용 목록에 없는 항목이 있어 중단: '+extra.join(', ')+' — 공개해도 되는 항목인지 사용자에게 확인 후 ALLOW에 추가');process.exit(1)}
  fs.writeFileSync(path.join(repo,'index.html'),doc);
  const imgDir=path.join(repo,'img');fs.mkdirSync(imgDir,{recursive:true});
  const have=new Set(fs.readdirSync(imgDir).filter(f=>f.endsWith('.jpg')).map(f=>f.slice(0,-4)));
  const missing=ids.filter(i=>!have.has(i)),unused=[...have].filter(i=>!ids.includes(i));
  fs.writeFileSync(path.join(repo,'.publish-missing.json'),JSON.stringify(missing));
  console.log(JSON.stringify({products:data.products.length,images:ids.length,missing:missing.length,unused,hash}));
})().catch(e=>{console.error(e);process.exit(1)});
