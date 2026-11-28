"""Draw the phone-case print template that flat artwork must follow.

Writes docs/case-template.png (1024 x 2103, the texture the 3D case reads): the case back of an
iPhone 17 Pro Max case with its full-width camera cut-out, bleed and safe area. Geometry mirrors
src/craft/phone.js.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CASE_W, CASE_H, CASE_R = .74, 1.52, .125
# The supplied iPhone 17 Pro Max model (metres), scaled so its width is .7 scene units.
MS = .7 / .079
PHONE_W, PHONE_H = .7, .1629 * MS
PHONE_TOP = PHONE_H / 2
PLATEAU_BOTTOM = (.0296 + .00335) * MS
CUT_X, CUT_TOP, CUT_BOTTOM = PHONE_W / 2 + .006, PHONE_TOP + .008, PLATEAU_BOTTOM - .012
CUT_R_TOP, CUT_R_BOTTOM = .116, .06
# Lens centres seen from behind (model x flipped), in scene units.
LENSES = [(-.025 * MS, (.064 + .00335) * MS), (-.025 * MS, (.045 + .00335) * MS), (-.007 * MS, (.054 + .00335) * MS)]
TW = 1024
S = TW / CASE_W  # template pixels per scene unit
TH = round(CASE_H * S)
SAFE = 70


def px(x, y):
    """Case-local units (origin centre, y up) to template pixels."""
    return (x + CASE_W / 2) * S, (CASE_H / 2 - y) * S


out = Path(__file__).resolve().parents[1] / 'docs' / 'case-template.png'
out.parent.mkdir(exist_ok=True)
img = Image.new('RGB', (TW, TH), (238, 232, 222))
d = ImageDraw.Draw(img)
try:
    font = ImageFont.truetype('msyh.ttc', 26)
    small = ImageFont.truetype('msyh.ttc', 22)
except OSError:
    font = small = ImageFont.load_default()

# Outside the rounded outline: not printed.
mask = Image.new('L', (TW, TH), 255)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, TW - 1, TH - 1], radius=round(CASE_R * S), fill=0)
img.paste((150, 150, 150), mask=mask)
d.rounded_rectangle([0, 0, TW - 1, TH - 1], radius=round(CASE_R * S), outline=(40, 40, 40), width=3)

# Camera cut-out: the phone's plateau shows through, nothing printed there.
x0, y0 = px(-CUT_X, CUT_TOP)
x1, y1 = px(CUT_X, CUT_BOTTOM)
d.rounded_rectangle([x0, y0, x1, y1], radius=round(CUT_R_BOTTOM * S), fill=(60, 60, 64))
d.rectangle([x0, y0, x1, y0 + CUT_R_TOP * S], fill=(60, 60, 64))
for lx, ly in LENSES:
    cx, cy = px(lx, ly)
    r = .0075 * MS * S
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(150, 150, 150), width=3)
d.text((x0 + 24, y1 - 60), '相机开孔：此区域不印刷', fill=(200, 200, 200), font=small)

# Safe area: below the cut-out, inside the edge.
d.rounded_rectangle([SAFE, y1 + 40, TW - SAFE, TH - SAFE], radius=round(CASE_R * S) - SAFE, outline=(200, 60, 40), width=2)
for y in range(0, TH, 24):
    d.line([TW / 2, y, TW / 2, y + 10], fill=(160, 150, 140), width=1)
d.text((SAFE + 16, TH - SAFE - 120), '红线内为安全区：重要纹样、文字放在红线内', fill=(200, 60, 40), font=font)
d.text((SAFE + 16, TH - SAFE - 80), f'画布 {TW} × {TH} px · iPhone 17 Pro Max 手机壳背面（从背后看）', fill=(80, 80, 80), font=font)
img.save(out)
print(out, img.size, 'cut-out bottom at', round(y1), 'px')
