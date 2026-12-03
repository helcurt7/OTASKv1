"""otask icon: the bullseye is the "O", the arrow is the word "task" flying up into it. Black & white ink with a little 3D depth.
Run:  python3 scripts/make-icon.py   (needs Pillow; uses the Caveat font from node_modules)
Writes assets/*.png and public/icon-*.png"""
import math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

SS = 2; W = 1024 * SS
FONT = 'node_modules/@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf'
s = lambda v: int(round(v * SS))

def blank(): return Image.new('L', (W, W), 0)

def blob(d, cx, cy, rx, ry, seed, fill, wob=0.012):
    random.seed(seed); ph = [random.random() * 6.28 for _ in range(3)]; pts = []
    for i in range(181):
        a = 2 * math.pi * i / 180
        k = 1 + wob * math.sin(3 * a + ph[0]) + wob * 0.7 * math.sin(5 * a + ph[1]) + wob * 0.3 * math.sin(7 * a + ph[2])
        pts.append((cx + rx * k * math.cos(a), cy + ry * k * math.sin(a)))
    d.polygon(pts, fill=fill)

# ---------- geometry (1024 design units) ----------
CB = (668, 372)                              # bullseye centre
RX, RY = 280, 220                            # tilted disc (perspective)
U = (math.cos(math.radians(45)), -math.sin(math.radians(45)))   # arrow direction: up-right, toward the bullseye
P = (-U[1], U[0])                            # perpendicular

def rings():
    m = blank(); d = ImageDraw.Draw(m)
    for (rx, ry, seed, col) in [(280, 220, 1, 255), (230, 178, 2, 0), (184, 142, 3, 255), (132, 102, 4, 0), (90, 70, 5, 255), (44, 34, 6, 0)]:
        blob(d, s(CB[0]), s(CB[1]), s(rx), s(ry), seed, col)
    return m

def disc():
    m = blank(); blob(ImageDraw.Draw(m), s(CB[0]), s(CB[1]), s(RX), s(RY), 1, 255); return m

def arrow():
    """The arrow: the word 'task' as the shaft, a solid head at the tip, small fins at the tail."""
    C = (CB[0], CB[1]); Lh = 165
    B = (C[0] - U[0] * Lh, C[1] - U[1] * Lh)
    # text, tapered: big at the tail, narrow where it meets the head (perspective: shot into the bullseye)
    f = ImageFont.truetype(FONT, s(250)); bb = f.getbbox('task'); k = s(700) / (bb[2] - bb[0])
    f = ImageFont.truetype(FONT, int(s(250) * k)); bb = f.getbbox('task'); tw0, th0 = bb[2] - bb[0], bb[3] - bb[1]
    pad = s(30); t0 = Image.new('L', (tw0 + 2 * pad, th0 + 2 * pad), 0)
    ImageDraw.Draw(t0).text((pad - bb[0], pad - bb[1]), 'task', font=f, fill=255, stroke_width=s(8), stroke_fill=255)
    t0 = t0.crop(t0.getbbox())
    tt = taper(t0, 0.92, 0.30)
    tw, th = tt.size
    t = Image.new('L', (tw + 2 * pad, th + 2 * pad), 0); t.paste(tt, (pad, pad))
    t = t.rotate(45, expand=True, resample=Image.BICUBIC)
    gap = 40
    centre = (B[0] - U[0] * (gap + tw / SS / 2), B[1] - U[1] * (gap + tw / SS / 2))
    m = blank(); m.paste(t, (s(centre[0]) - t.width // 2, s(centre[1]) - t.height // 2), t)
    d = ImageDraw.Draw(m)
    # head
    hw = 76
    notch = (C[0] - U[0] * Lh * 0.74, C[1] - U[1] * Lh * 0.74)
    d.polygon([(s(C[0]), s(C[1])), (s(B[0] + P[0] * hw), s(B[1] + P[1] * hw)), (s(notch[0]), s(notch[1])), (s(B[0] - P[0] * hw), s(B[1] - P[1] * hw))], fill=255)
    # short neck joining the head and the last letter
    d.line([(s(B[0] - U[0] * (gap + 6)), s(B[1] - U[1] * (gap + 6))), (s(B[0] + U[0] * 30), s(B[1] + U[1] * 30))], fill=255, width=s(24))
    return m

def taper(img, f0, f1):
    """Scale an image column-by-column from factor f0 (left) to f1 (right) in both width and height: a simple perspective."""
    w, h = img.size; step = max(2, SS); cols = []; x = 0
    while x < w:
        f = f0 + (f1 - f0) * (x / w); sw = min(step, w - x)
        cols.append((img.crop((x, 0, x + sw, h)).resize((max(1, round(sw * f)), max(1, round(h * f))), Image.BICUBIC), f)); x += sw
    out = Image.new('L', (sum(c.width for c, _ in cols), int(h * f0) + 2), 0); px = 0
    for c, f in cols: out.paste(c, (px, (out.height - c.height) // 2)); px += c.width
    return out

def dilate(m, r):
    return m.filter(ImageFilter.GaussianBlur(s(r))).point(lambda v: 255 if v > 24 else 0)

def layer(mask, color, alpha=255):
    im = Image.new('RGBA', mask.size, color + (0,)); a = mask.point(lambda v: v * alpha // 255); im.putalpha(a); return im

def shifted(mask, dx, dy):
    out = Image.new('L', mask.size, 0); out.paste(mask, (s(dx), s(dy))); return out   # no wrap-around

def compose():
    out = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    D, R, A = disc(), rings(), arrow()
    # soft contact shadow under the target
    sh = shifted(D, 34, 78).filter(ImageFilter.GaussianBlur(s(26))); out.alpha_composite(layer(sh, (0, 0, 0), 70))
    # target thickness (the disc edge): stacked copies going down, light -> dark grey
    for i in range(30, 0, -1):
        g = int(150 - i * 2.6); out.alpha_composite(layer(shifted(D, 0, i), (g, g, g)))
    out.alpha_composite(layer(D, (255, 255, 255)))                       # white face
    out.alpha_composite(layer(R, (17, 17, 17)))                           # black rings
    # arrow: shadow, white halo, extrusion (down-right), black face
    out.alpha_composite(layer(shifted(A, 26, 40).filter(ImageFilter.GaussianBlur(s(16))), (0, 0, 0), 85))
    out.alpha_composite(layer(shifted(dilate(A, 11), 9, 9), (255, 255, 255)))
    for i in range(18, 0, -1):
        g = int(150 - i * 3.4); out.alpha_composite(layer(shifted(A, i * 0.7, i * 0.9), (g, g, g)))
    out.alpha_composite(layer(A, (17, 17, 17)))
    return out.resize((1024, 1024), Image.LANCZOS)

def fit(img, target):
    box = img.split()[3].point(lambda v: 255 if v > 8 else 0).getbbox(); art = img.crop(box)
    k = target / max(art.size); art = art.resize((max(1, int(art.width * k)), max(1, int(art.height * k))), Image.LANCZOS)
    out = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); out.paste(art, (512 - art.width // 2, 512 - art.height // 2), art); return out

def on_white(img): bg = Image.new('RGBA', img.size, (255, 255, 255, 255)); bg.alpha_composite(img); return bg.convert('RGB')

def mono(img):  # one-colour themed icon: darkness -> opacity (white halo becomes a cut-out)
    r, g, b, a = img.split(); lum = ImageChops.invert(Image.merge('RGB', (r, g, b)).convert('L'))
    al = ImageChops.multiply(lum, a); out = Image.new('RGBA', img.size, (0, 0, 0, 0)); out.putalpha(al); return out

art = compose()
full, safe = fit(art, 820), fit(art, 560)
on_white(full).save('assets/icon.png')
safe.save('assets/android-icon-foreground.png')
mono(safe).save('assets/android-icon-monochrome.png')
Image.new('RGB', (1024, 1024), (255, 255, 255)).save('assets/android-icon-background.png')
fit(art, 640).save('assets/splash-icon.png')
on_white(full).resize((48, 48), Image.LANCZOS).save('assets/favicon.png')
for n in (512, 192): on_white(full).resize((n, n), Image.LANCZOS).save(f'public/icon-{n}.png')
print('icons written')

# ---------- navy variant: ambient gradient (deep navy -> blue -> soft purple) with a light-blue glow behind the target ----------
def gradient(n=1024):
    c = [(7, 12, 40), (28, 55, 135), (112, 96, 214)]            # deep navy -> blue -> violet
    im = Image.new('RGB', (n, n)); d = ImageDraw.Draw(im)
    for i in range(2 * n):
        t = i / (2 * n - 1); a, b, u = (c[0], c[1], t * 2) if t < .5 else (c[1], c[2], (t - .5) * 2)
        d.line([(i, 0), (0, i)], fill=tuple(int(a[k] + (b[k] - a[k]) * u) for k in range(3)), width=2)   # diagonal bands, top-left -> bottom-right
    glow = Image.new('L', (n, n), 0); ImageDraw.Draw(glow).ellipse([n * .34, n * .08, n * .98, n * .62], fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(n * .09))
    return Image.composite(Image.new('RGB', (n, n), (130, 190, 255)), im, glow.point(lambda v: int(v * .55)))

def white_art(img):  # the art as white ink with a see-through halo
    m = mono(img); out = Image.new('RGBA', img.size, (244, 248, 255, 0)); out.putalpha(m.split()[3]); return out

bg = gradient().convert('RGBA')
icon = bg.copy(); icon.alpha_composite(white_art(full)); icon.convert('RGB').save('assets/navy/icon.png')
white_art(safe).save('assets/navy/android-icon-foreground.png')
bg.convert('RGB').save('assets/navy/android-icon-background.png')
icon.convert('RGB').resize((48, 48), Image.LANCZOS).save('assets/navy/favicon.png')
print('navy icons written')
