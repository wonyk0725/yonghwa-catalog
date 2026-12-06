# -*- coding: utf-8 -*-
"""블러블러 판매수집 CSV를 관리자 DB(admin/erp/store/<YYYY-MM>) 문서로 합칩니다.
사용: python3 merge_sales.py <catalog.json> <costs.json> <settings.json> <storemap.json> <판매.csv> <기존문서폴더> <출력폴더>
- 기존문서폴더: admin/erp/store/<YYYY-MM>.json (ArtifactData get 저장본). 없으면 빈 폴더.
- 같은 상품주문번호는 덮어쓰고, 이미 고정된 원가(uc)는 유지합니다. 새 행은 오늘 시세로 원가를 고정합니다.
- 관리자 페이지의 costOf()/couponCat()/guessCat() 과 같은 계산입니다. 바꿀 때는 둘을 함께 바꾸세요.
- 결과 파일에는 판매·원가 정보가 들어 있으니 저장소에 넣지 마세요(임시 폴더에만 만드세요)."""
import csv, datetime as dt, json, os, re, sys

def load(p):
    d = json.load(open(p, encoding="utf-8"))
    return d.get("data", d) if isinstance(d, dict) else d

def guess_cat(p):
    n = (p.get("name") or "") + " " + (p.get("spec") or "")
    if re.search("우산", n): return "우산"
    if re.search("보온병", n): return "보온병"
    if re.search("보틀|쉐이커", n): return "보틀"
    if re.search("콜드컵", n): return "콜드컵"
    if re.search("글라스|고블렛", n): return "글라스·컵"
    if re.search("머그", n) and not re.search("트래블 머그", n): return "머그"
    if re.match(r"SS\b", p.get("name") or "") or re.search("텀블러|퀜처|켄처|트래블 머그|트래블러", n): return "텀블러"
    if re.search("컵", n): return "글라스·컵"
    if re.search("비아|VIA|커피|원두", n): return "커피"
    return "기타"

def coupon_cat(p, costs):
    n = p.get("name") or ""; c = costs.get(p["id"]) or {}
    if re.search("미니 ?콜드컵", n): return bool(c.get("coupon"))
    return (p.get("cat") or guess_cat(p)) in ("텀블러", "보온병") or "콜드컵" in n or bool(c.get("coupon"))

def cost_of(p, costs, st):
    c = costs.get(p["id"]) or {}
    if c.get("manual") not in (None, ""): return round(float(c["manual"]))
    lst = p.get("list")
    if c.get("src") == "외부채널":
        xr = float(c.get("xrate") or 0)
        if not xr or not lst: return 0
        cp = float(st.get("coupon") or 0) if p.get("brand") == "스타벅스" and coupon_cat(p, costs) else 0
        return round(lst * xr / 100 - cp)
    if p.get("brand") == "스탠리" and lst and (not c.get("src") or c.get("src") == "무신사") and float(st.get("stanleyRate") or 0):
        return round(lst * float(st["stanleyRate"]) / 100)
    if c.get("src") not in ("매장", "리저브") or not lst: return 0
    base = lst * float(st["rate"]) / 100; star = lst / 10000 * (float(st["star8"]) / 8)
    coupon = (float(st["reserveCoupon"]) if c.get("src") == "리저브" else float(st["coupon"])) if coupon_cat(p, costs) else 0
    return round(base - star - coupon)

def main():
    cat, costs, st, smap, csvp, olddir, outdir = sys.argv[1:8]
    prods = {p["id"]: p for p in load(cat)["products"]}
    costs = load(costs).get("items", {}); st = load(st); smap = load(smap).get("map", {})
    N = lambda v: int(float(str(v).replace(",", ""))) if str(v or "").strip() else 0
    today = dt.date.today().isoformat(); by = {}
    for r in csv.DictReader(open(csvp, encoding="utf-8-sig")):
        d = (r.get("결제일") or "")[:10]
        if not re.match(r"\d{4}-\d{2}-\d{2}$", d) or not r.get("상품주문번호"): continue
        by.setdefault(d[:7], []).append({"po": r["상품주문번호"], "oid": r["주문번호"], "d": d, "st": r["주문상태"], "cl": r.get("클레임상태") or "",
            "pn": r["상품번호"], "on": r["원상품번호"], "nm": r["상품명"], "op": r.get("옵션") or "", "q": N(r["수량"]), "pay": N(r["결제금액"]),
            "ship": N(r["배송비"]), "fee": sum(N(r.get(k)) for k in ("결제수수료", "판매수수료", "채널수수료", "연동수수료")), "set": N(r["정산예정금액"])})
    os.makedirs(outdir, exist_ok=True); report = []
    for m, rows in sorted(by.items()):
        op = os.path.join(olddir, m + ".json")
        old = load(op).get("rows", []) if os.path.exists(op) else []
        mp = {x["po"]: x for x in old}; new = upd = 0
        for x in rows:
            o = mp.get(x["po"])
            if o and (o.get("uc") or 0) > 0: x["uc"], x["ucAt"] = o["uc"], o.get("ucAt")
            elif not re.match(r"(쇼핑백|포장재)\s*추가", x["op"]):
                pid = smap.get(x["pn"]) or smap.get("o" + x["on"]); p = prods.get(pid)
                u = cost_of(p, costs, st) if p else 0
                if u > 0: x["uc"], x["ucAt"] = u, today
            if o: upd += 1
            else: new += 1
            mp[x["po"]] = x
        out = sorted(mp.values(), key=lambda x: x["d"])
        json.dump({"rows": out, "updatedAt": dt.datetime.now().isoformat()}, open(os.path.join(outdir, m + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
        report.append(f"{m}: 새 {new}건 · 갱신 {upd}건 · 합계 {len(out)}건")
    print("\n".join(report) or "불러올 판매내역 없음")

if __name__ == "__main__":
    main()
