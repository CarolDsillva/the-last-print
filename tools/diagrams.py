"""Draw the two gallery diagrams from the same numbers the Lens core uses (core/trees.ts, core/part.ts, core/printFit.ts)."""
import math, sys
from PIL import Image, ImageDraw, ImageFont
OUT = sys.argv[1]
F = "C:/Windows/Fonts/"
def font(sz, bold=False): return ImageFont.truetype(F + ("segoeuib.ttf" if bold else "segoeui.ttf"), sz)
BG, INK, MUTE, IND, VIO = "#F4F3FF", "#0B0B12", "#5A5870", "#2A1FA8", "#5B4BFF"
RED, GREEN, AMBER, CYAN, PINK, GREY = "#E5484D", "#2FA36B", "#E0A21B", "#38B2D9", "#E04CC0", "#B9B7C9"

def canvas(title, sub):
    im = Image.new("RGB", (1920, 1080), BG); d = ImageDraw.Draw(im)
    d.text((110, 70), title, font=font(60, True), fill=INK)
    d.text((112, 150), sub, font=font(30), fill=MUTE)
    return im, d

def arrow(d, a, b, col, w=4):
    d.line([a, b], fill=col, width=w)
    ang = math.atan2(b[1]-a[1], b[0]-a[0])
    for s in (-1, 1):
        d.line([b, (b[0]-18*math.cos(ang+s*0.45), b[1]-18*math.sin(ang+s*0.45))], fill=col, width=w)

# ---------- 1. Fit measurement, top-down ----------
im, d = canvas("How the fit check measures", "Top-down view. Pinch both edges of a spot; the Lens measures the print along that same line.")
# left: the geometry. Shelf footprint w x d (174.25 x 63.75 mm), turned 25° about up.
cx, cy, S = 520, 560, 1.9            # px per mm
w, dd, th = 174.25, 63.75, math.radians(25)
ux = (math.cos(th), math.sin(th)); uz = (-math.sin(th), math.cos(th))
pts = [(cx + S*(sx*w/2*ux[0] + sz*dd/2*uz[0]), cy + S*(sx*w/2*ux[1] + sz*dd/2*uz[1])) for sx, sz in [(-1,-1),(1,-1),(1,1),(-1,1)]]
d.polygon(pts, fill="#DCEFF7", outline=CYAN, width=5)
d.text((cx-70, cy-18), "the print", font=font(28, True), fill=IND)
# local axes
arrow(d, (cx, cy), (cx + 120*ux[0], cy + 120*ux[1]), IND, 4); d.text((cx + 130*ux[0]-6, cy + 130*ux[1]-4), "x′ (w)", font=font(26), fill=IND)
arrow(d, (cx, cy), (cx + 90*uz[0], cy + 90*uz[1]), IND, 4); d.text((cx + 100*uz[0]-60, cy + 100*uz[1]-6), "z′ (d)", font=font(26), fill=IND)
# projection onto measured line (horizontal, u = +x)
xs = [p[0] for p in pts]; lo, hi = min(xs), max(xs); ly = 820
for x in (lo, hi): d.line([(x, max(p[1] for p in pts)+4), (x, ly-14)], fill=GREY, width=3)
d.line([(lo, ly), (hi, ly)], fill=CYAN, width=10)
ext = w*abs(ux[0]) + dd*abs(uz[0])
d.text(((lo+hi)/2-150, ly+18), f"print along the line = {ext:.1f} mm", font=font(28, True), fill=IND)
# gap marks a, b
ga, gb = cx - S*185/2, cx + S*185/2; gy = 300
d.line([(ga, gy), (gb, gy)], fill=VIO, width=6)
for x, n in ((ga, "a"), (gb, "b")):
    d.ellipse([x-16, gy-16, x+16, gy+16], fill=VIO); d.text((x-8, gy-62), n, font=font(34, True), fill=VIO)
d.text((cx-170, gy+24), "gap = |b − a| · 10 mm", font=font(28, True), fill=VIO)
arrow(d, (ga-60, gy+90), (ga+40, gy+90), MUTE, 3); d.text((ga-60, gy+102), "u", font=font(28, True), fill=MUTE)
d.text((110, 910), f"Turned 25°, the 174.25 mm shelf is {ext:.1f} mm along the line:", font=font(26), fill=MUTE)
d.text((110, 948), f"in niche B that's only {185-ext:.1f} mm spare, amber \"Tight\".", font=font(26), fill=MUTE)
d.text((110, 986), "Turning the print changes the answer.", font=font(26), fill=MUTE)
# right: formula, thresholds, the two niches
X = 1060
d.rounded_rectangle([X-30, 250, 1820, 470], 24, fill="white")
d.text((X, 270), "print = s · ( w·|x′·u| + h·|y′·u| + d·|z′·u| )", font=font(36, True), fill=INK)
d.text((X, 325), "u: unit direction a→b · x′ y′ z′: the print's axes after its rotation", font=font(24), fill=MUTE)
d.text((X, 358), "s: scale (verdicts only at true size, s = 1) · rounded to 0.1 mm", font=font(24), fill=MUTE)
d.text((X, 405), "spare = gap − print", font=font(36, True), fill=INK)
rows = [(GREEN, "spare ≥ 0.5 mm", "fits, S mm spare"), (AMBER, "0 ≤ spare < 0.5 mm", "Tight: S mm spare"), (RED, "spare < 0", "X mm too wide · scale to N%")]
for i, (c, a, b) in enumerate(rows):
    y = 510 + i*58
    d.ellipse([X, y+6, X+30, y+36], fill=c); d.text((X+48, y), a, font=font(28, True), fill=INK); d.text((X+330, y), b, font=font(28), fill=MUTE)
# niche bars at true size, upright (print 174.3 mm along the wall)
def bar(y, gap, col, text):
    k = 3.6; x0 = X
    d.rectangle([x0, y, x0 + k*gap, y+46], outline=INK, width=3)
    d.rectangle([x0, y+8, x0 + k*174.3, y+38], fill=col)
    d.text((x0, y-40), text, font=font(28, True), fill=INK)
bar(780, 170.0, RED, "Niche A 170.0 mm → 4.3 mm too wide · scale to 97%")
bar(900, 185.0, GREEN, "Niche B 185.0 mm → fits, 10.7 mm spare")
d.text((X+48, 690), "N = floor(s · gap · 100 / print)", font=font(24), fill=MUTE)
d.text((X, 965), "Coloured bar: the print at 174.3 mm. Outline: the niche.", font=font(24), fill=MUTE)
im.save(OUT + "/diagram-fit-measurement.png")

# ---------- 2. Support removal order ----------
im, d = canvas("The support removal order", "Easy and far from the fragile corner first. The supports touching it come off last, once nothing else pulls on it.")
# side view: x (cm) right, y (cm) up. Part: pillar -1.45..-0.55 (0..2), arm -0.55..1.45 (1.485..2)
SC, OX, OY = 270, 720, 900
P = lambda x, y: (OX + x*SC, OY - y*SC)
STEP = {1: CYAN, 2: "#3E8EDE", 3: VIO, 4: AMBER, 5: RED}
d.line([P(-2.0, 0), P(1.9, 0)], fill=GREY, width=6); d.text(P(1.55, -0.12), "build plate", font=font(24), fill=MUTE)
d.polygon([P(-1.45, 0), P(-0.55, 0), P(-0.55, 1.485), P(1.45, 1.485), P(1.45, 2.0), P(-1.45, 2.0)], fill="white", outline=INK, width=4)
d.text(P(-1.4, 1.0), "pillar", font=font(30, True), fill=INK); d.text(P(0.2, 1.93), "arm (20 mm)", font=font(28, True), fill=INK)
# trees (x of footprint, contact points) at their real positions; t8-t11 also touch the pillar face at y = 1.3
trees = [(1.2, 1, [1.3]), (0.75, 2, [0.75]), (0.25, 3, [0.25]), (0.5, 4, [0.2, 0.8, 0.5]), (-0.25, 5, [-0.42])]
for fx, st, tips in trees:
    c = STEP[st]; top = 1.485 - 0.05
    split = top - (0.9 if st == 4 else 0.25 if st == 5 else 0.5)
    d.ellipse([P(fx, 0)[0]-24, P(fx, 0)[1]-8, P(fx, 0)[0]+24, P(fx, 0)[1]+8], fill=c)
    d.line([P(fx, 0), P(fx, split)], fill=c, width=12)
    for tx in tips:
        d.line([P(fx, split), P(tx, top)], fill=c, width=6); d.ellipse([P(tx, top)[0]-11, P(tx, top)[1]-11, P(tx, top)[0]+11, P(tx, top)[1]+11], fill=PINK)
    if st == 5:
        d.line([P(fx, split), P(-0.55+0.05, 1.3)], fill=c, width=6); x, y = P(-0.5, 1.3); d.ellipse([x-11, y-11, x+11, y+11], fill=PINK)
    bx, by = P(fx, 0.55 if st != 4 else 0.3)
    d.ellipse([bx-30, by-30, bx+30, by+30], fill="white", outline=c, width=5); d.text((bx-11, by-24), str(st), font=font(36, True), fill=c)
x, y = P(-0.55, 1.485); d.ellipse([x-46, y-46, x+46, y+46], outline=RED, width=4)
d.line([(x-30, y-40), (x-120, y-230)], fill=RED, width=3); d.text((x-330, y-275), "fragile corner: arm meets pillar", font=font(28, True), fill=RED)
# legend
L = [(1, "Outer trees at the free edge", "t1, t2 · grip low, twist, don't pull straight up"),
     (2, "Next trees toward the pillar", "t3, t4"), (3, "Last trees before the pillar", "t5, t6"),
     (4, "Branches under the middle", "t7 · snip stubborn tips with flush cutters"),
     (5, "Dense group at the pillar junction · careful", "t8–t11 · they touch the corner and the pillar face")]
for i, (n, a, b) in enumerate(L):
    y = 240 + i*62
    d.ellipse([1180, y, 1222, y+42], fill=STEP[n]); d.text((1193, y-1), str(n), font=font(30, True), fill="white")
    d.text((1240, y-6), a, font=font(28, True), fill=INK); d.text((1240, y+28), b, font=font(22), fill=MUTE)
d.text((1180, 580), "11 PLA tree supports, 5 steps.", font=font(28, True), fill=INK)
d.text((1180, 620), "The core sorts steps by number;", font=font(26), fill=MUTE)
d.text((1180, 654), "only the last step is marked careful.", font=font(26), fill=MUTE)
d.text((110, 990), "Side view at real proportions: positions from the Lens's support data (core/trees.ts), part from the STL (core/part.ts).", font=font(24), fill=MUTE)
im.save(OUT + "/diagram-support-order.png")
