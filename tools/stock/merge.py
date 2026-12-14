#!/usr/bin/env python3
"""29CM·카카오 조회 결과를 상품리스트(admin/catalog)에 반영한다.
사용: python3 merge.py <catalog.json> <s29.txt> <kakao.txt> <출력 catalog.json>
- 29CM/카카오 중 한 곳이라도 구매 가능하면 구매 가능
- 수량: 29CM 최대 구매가능 수량, 카카오에서만 구매 가능하면 1
- 목록에 없던 컬러는 추가(콜라보·한정 컬렉션 이름은 제외)
- 결과 표기: X=판매종료 확인, E=조회 실패(결과에 아예 없는 상품도 실패로 본다)
- 판매종료가 확인된 상품(조회된 곳 모두 X)은 모든 컬러를 품절(재고 0)로 바꾼다
- 조회 실패(E)가 끼어 있으면 품절로 바꾸지 않는다: 두 곳 다 정보가 없으면 기존 값 유지,
  한 곳만 조회됐으면 구매가능→품절 전환은 하지 않는다(가능 전환·수량 갱신·새 컬러는 반영)
- 한 사이트에서 실패가 20%를 넘으면 화면 변경으로 보고 그 사이트 결과는 통째로 쓰지 않는다(경고 출력)"""
FAIL_LIMIT = 0.2
import json, re, sys, datetime, os
HERE = os.path.dirname(os.path.abspath(__file__))
cat_path, s29_path, k_path, out_path = sys.argv[1:5]
MAP = json.load(open(os.path.join(HERE, 'map.json')))
COLLAB = re.compile(r'컬렉션|콜라보|한정|PSG|유벤투스|메시|슈퍼스타|홀리데이|팀 |GOAT|x |웨스턴|하이퍼그립', re.I)

def key(n):
    n = n.replace(' ', '')
    for a, b in [('블로썸', '블라썸'), ('블러썸', '블라썸'), ('샴폐인', '샴페인'), ('폐일', '페일'), ('플로스트', '프로스트'),
                 ('에브리콧', '에프리콧'), ('스테인리스', '스테인레스'), ('2.0', '')]:
        n = n.replace(a, b)
    return n

def read(path):
    out = {}
    for line in open(path, encoding='utf-8'):
        line = line.strip()
        if not line.startswith('#'):
            continue
        k, _, rest = line[1:].partition(' ')
        if rest in ('X', 'E') or not rest:
            out[k] = rest or 'E'; continue
        d = {}
        for it in rest.split('|'):
            n, _, v = it.rpartition(' ')
            if n:
                d[n] = int(v)
        out[k] = d
    return out

S29, SK = read(s29_path), read(k_path)
warn = []
def check(name, R, ids):
    ids = set(ids)
    fail = [i for i in ids if R.get(i, 'E') == 'E']
    if ids and len(fail) / len(ids) > FAIL_LIMIT:
        warn.append(f"⚠ {name} 조회 실패 {len(fail)}/{len(ids)} — 화면이 바뀐 것 같아 {name} 결과는 반영하지 않음(기존 값 유지)")
        return {}
    return R
S29 = check('29CM', S29, [m['p29'] for m in MAP if m.get('p29')])
SK = check('카카오', SK, [m['no'] for m in MAP if m.get('kakao')])
doc = json.load(open(cat_path))
data = doc.get('data', doc)
by_no = {m['no']: m for m in MAP}
today = datetime.date.today().isoformat()
rep = []
for p in data['products']:
    m = by_no.get(p.get('no'))
    if not m:
        continue
    a = S29.get(m['p29'], 'E') if m.get('p29') else None
    k = SK.get(p['no'], 'E') if m.get('kakao') else None
    states = [x for x in (a, k) if x is not None]
    failed = 'E' in states
    a = a if isinstance(a, dict) else None
    k = k if isinstance(k, dict) else None
    if a is not None:
        a = {re.sub(r'^(\d+)m\s', r'\1ml ', n): v for n, v in a.items()}
    if a is not None and m.get('size'):
        a = {re.sub(r'^\d+(\.\d+)?(ml|L)\s+', '', n): v for n, v in a.items() if n.startswith(m['size'] + ' ')}
    elif a is not None:
        a = {re.sub(r'^\d+(\.\d+)?(ml|L)\s+', '', n): v for n, v in a.items()}
    if a is None and k is None:
        if failed or not states:
            rep.append(f"{p['no']} {p['name']} {p.get('spec','')}: 조회 실패 → 기존 값 유지")
            continue
        chg = [c['n'] for c in (p.get('colors') or []) if c.get('ok')]
        for c in p.get('colors') or []:
            c['ok'] = False; c.pop('q', None)
        p['stockAt'] = today
        rep.append(f"{p['no']} {p['name']} {p.get('spec','')}: 판매종료 확인 → 전체 품절(재고 0)" + (f" · →품절 {', '.join(chg)}" if chg else ''))
        continue
    src = {}
    for n, q in (a or {}).items():
        src.setdefault(key(n), {'n': n})['a'] = q
    for n, v in (k or {}).items():
        src.setdefault(key(n), {'n': n})['k'] = v
    E = p.get('colors') or []
    byk = {key(c['n']): c for c in E}
    new, chg = [], []
    def apply(c, s):
        aq = s.get('a'); kok = s.get('k') == 1
        aok = aq is not None and aq != 0
        c['ok'] = bool(aok or kok)
        if aok and aq > 0: c['q'] = aq
        elif aok or kok: c['q'] = 1
        else: c.pop('q', None)
    for kk, c in byk.items():
        old, oldq = c['ok'], c.get('q')
        s = src.get(kk)
        if s: apply(c, s)
        elif not failed: c['ok'] = False; c.pop('q', None)
        if failed and old and not c['ok']:  # 한 곳이 실패했으면 그곳에서 팔 수도 있으니 품절로 바꾸지 않는다
            c['ok'] = True
            if oldq is not None: c['q'] = oldq
        if old != c['ok']:
            chg.append(('→가능 ' if c['ok'] else '→품절 ') + c['n'])
    for kk, s in src.items():
        if kk in byk or COLLAB.search(s['n']):
            continue
        c = {'n': s['n']}; apply(c, s); E.append(c); new.append(s['n'])
    p['colors'] = E
    p['stockAt'] = today
    okn = sum(1 for c in E if c['ok'])
    rep.append(f"{p['no']} {p['name']} {p.get('spec','')}: 구매가능 {okn}/{len(E)}" + (" · 한 곳 조회 실패(품절 전환 보류)" if failed else '') + (f" · 새 컬러 {', '.join(new)}" if new else '') + (f" · 변경 {', '.join(chg)}" if chg else ''))
data['updatedAt'] = today
json.dump({'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'data': data}, open(out_path, 'w'), ensure_ascii=False)
print('\n'.join(warn + rep))
