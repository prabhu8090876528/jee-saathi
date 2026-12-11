"""Draw the app icons from the existing brand mark (the `maths` icon path the sidebar uses):
   M4 20h17  /  M6 22V3  /  M8 16q4-18 12 0
   Colours come from the existing CSS variables: --green #21473b, --paper #f7f5ef. No new logo. """
from PIL import Image, ImageDraw
GREEN = (33, 71, 59, 255)
PAPER = (247, 245, 239, 255)

def draw(size, maskable=False):
    S = 4                      # supersample for smooth edges
    W = size * S
    img = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # maskable icons need a safe area: fill the whole square, keep the mark inside 80 %
    inset = 0 if not maskable else int(W * 0.10)
    d.rounded_rectangle([inset, inset, W - inset, W - inset],
                        radius=0 if maskable else int(W * 0.22), fill=GREEN)
    # the 24x24 icon box, scaled into the tile
    pad = W * (0.20 if maskable else 0.16)
    box = W - 2 * pad
    k = box / 24.0
    ox, oy = pad, pad
    lw = max(2, int(box * 0.085))
    def P(x, y): return (ox + x * k, oy + y * k)
    d.line([P(4, 20), P(21, 20)], fill=PAPER, width=lw)        # M4 20h17
    d.line([P(6, 22), P(6, 3)], fill=PAPER, width=lw)          # M6 22V3
    # M8 16 q4 -18 12 0  -> quadratic bezier from (8,16) with control (12,-2) to (20,16)
    pts = []
    for i in range(41):
        t = i / 40.0
        x = (1 - t) ** 2 * 8 + 2 * (1 - t) * t * 12 + t ** 2 * 20
        y = (1 - t) ** 2 * 16 + 2 * (1 - t) * t * (-2) + t ** 2 * 16
        pts.append(P(x, y))
    d.line(pts, fill=PAPER, width=lw, joint='curve')
    return img.resize((size, size), Image.LANCZOS)

for size, name in [(192, 'icon-192.png'), (512, 'icon-512.png')]:
    draw(size).save(name)
draw(512, maskable=True).save('icon-512-maskable.png')
print('icons written')
