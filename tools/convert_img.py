"""사진 한 장을 공개 페이지용 JPEG(최대 1200px, 흰 배경)로 변환한다.
사용: python3 tools/convert_img.py <원본 파일> <저장소>/img/<asset id>.jpg"""
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src)
if im.mode in ("RGBA", "LA", "P"):
    im = im.convert("RGBA"); bg = Image.new("RGB", im.size, (255, 255, 255)); bg.paste(im, mask=im.split()[-1]); im = bg
else:
    im = im.convert("RGB")
im.thumbnail((1200, 1200))
im.save(dst, "JPEG", quality=88)
