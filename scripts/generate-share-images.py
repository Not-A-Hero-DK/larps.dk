"""Regenerate the original 1200×630 preview artwork (Pillow with WOFF2 support)."""
import json
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PAGES = json.loads((ROOT / "server/share-pages.json").read_text())
OUT = ROOT / "public/assets/share"
PINE, PAPER, MUTED, RUST, GREEN, LINE = (
    "#1b3b2b", "#fdf9ed", "#b9d1c0", "#84250b", "#dce8d7", "#9ab19f"
)
SCALE = 2


@lru_cache(maxsize=None)
def make_font(name, size, weight=None):
    font = ImageFont.truetype(str(ROOT / "public/fonts" / f"{name}.woff2"), size * SCALE)
    if weight:
        font.set_variation_by_axes([weight])
    return font


def artwork(canvas, kind):
    """Illustrative icons, not a map or screenshot with fake venue data."""
    d = ImageDraw.Draw(canvas)
    def coords(values):
        return tuple(v * SCALE for v in values)
    def line(points, fill=PINE, width=4):
        d.line([coords(p) for p in points], fill=fill, width=width * SCALE, joint="curve")
    def rounded(rectangle, radius=18, fill=PAPER, outline=PINE, width=4):
        d.rounded_rectangle(coords(rectangle), radius=radius*SCALE, fill=fill, outline=outline, width=width*SCALE)
    def circle(x, y, r, fill=PINE, outline=None, width=4):
        d.ellipse(coords((x-r, y-r, x+r, y+r)), fill=fill, outline=outline, width=width*SCALE)
    def polygon(points, fill):
        d.polygon([coords(p) for p in points], fill=fill)

    # Decorative contour lines evoke the homepage's trail artwork.
    for offset in range(-130, 701, 52):
        line([(744, offset), (800, offset+26), (850, offset+18), (905, offset+50),
              (960, offset+84), (1040, offset+47), (1100, offset+27), (1200, offset+65)], LINE, 1)
    rounded((765, 124, 1142, 505), 28, GREEN, LINE, 2)
    circle(953, 313, 143, PAPER, PINE, 2)
    if kind == "home":
        # A compass rose and meandering trail signify exploration.
        line([(839, 362), (889, 367), (907, 322), (957, 335), (1006, 279), (1068, 268)], RUST, 7)
        circle(839, 362, 10, RUST)
        circle(1068, 268, 10, RUST)
        polygon([(953, 174), (975, 258), (953, 245), (931, 258)], PINE)
        polygon([(953, 452), (931, 370), (953, 382), (975, 370)], PINE)
        line([(823, 312), (846, 312)], PINE, 4)
        line([(1060, 312), (1083, 312)], PINE, 4)
    elif kind == "venues":
        # Abstract folded map with deliberately non-geographic markings.
        polygon([(823,238),(902,210),(983,238),(1078,210),(1078,383),(983,409),(902,381),(823,409)], GREEN)
        line([(823,238),(902,210),(983,238),(1078,210),(1078,383),(983,409),(902,381),(823,409),(823,238)])
        line([(902,210),(902,381)])
        line([(983,238),(983,409)])
        for x,y in [(859,288),(951,275),(1025,324)]:
            polygon([(x-15,y),(x+15,y),(x,y+27)], RUST)
            circle(x,y,17,RUST)
            circle(x,y,6,PAPER)
    elif kind == "hosting":
        rounded((830, 230, 1076, 394), 14)
        line([(830,264),(1076,264)])
        for x in [853,873,893]:
            circle(x,247,4,RUST)
        line([(856,299),(925,299)], RUST, 8)
        line([(856,323),(964,323)], PINE, 5)
        line([(856,341),(944,341)], PINE, 5)
        rounded((980,291,1053,365), 9, GREEN, LINE, 2)
        line([(1000,329),(1018,345),(1038,310)], RUST, 5)
    elif kind == "projects":
        rounded((855,215,1050,373), 10, GREEN)
        rounded((830,253,1076,415), 12)
        polygon([(847,391),(906,310),(942,356),(986,298),(1059,391)], GREEN)
        line([(847,391),(906,310),(942,356),(986,298),(1059,391)], PINE, 4)
        circle(1030,290,13,RUST)
    elif kind == "archive":
        rounded((837,235,1069,395), 12, GREEN)
        line([(953,235),(953,395)], PINE, 4)
        for y in [276,300,324,348]:
            line([(860,y),(932,y)], LINE, 4)
            line([(974,y),(1046,y)], LINE, 4)
        polygon([(1006,235),(1032,235),(1032,290),(1019,278),(1006,290)], RUST)
    elif kind == "contact":
        rounded((830,250,1076,380), 12)
        line([(831,258),(953,336),(1075,258)], PINE, 5)
        line([(831,375),(908,319)], RUST, 4)
        line([(1074,375),(999,319)], RUST, 4)
        circle(953,336,13,RUST)


def render(page):
    image = Image.new("RGB", (1200*SCALE, 630*SCALE), GREEN)
    artwork(image, page["image"])
    draw = ImageDraw.Draw(image)
    draw.rectangle((0,0,726*SCALE,630*SCALE), fill=PINE)
    def text(x, y, label, name, size, color, weight=None):
        draw.text((x*SCALE,y*SCALE), label, font=make_font(name,size,weight), fill=color, anchor="lt")
    text(64,55,"LARPs.dk","crimson-pro",50,PAPER,650)
    draw.rectangle((64*SCALE,124*SCALE,135*SCALE,129*SCALE), fill="#ffb59e")
    text(64,158,page["label"],"lato-bold",21,"#ffb59e")
    size = 76
    while max(make_font("crimson-pro",size,650).getlength(s) for s in page["heading"]) > 610*SCALE:
        size -= 2
    for i, heading in enumerate(page["heading"]):
        text(60,220+i*79,heading,"crimson-pro",size,PAPER,650)
    for i, caption in enumerate(page["caption"]):
        text(64,406+i*37,caption,"lato-regular",29,MUTED)
    text(64,557,"Et fællesskabsprojekt fra Not A Hero","lato-bold",22,PAPER)
    image.resize((1200,630),Image.Resampling.LANCZOS).save(OUT / f'{page["image"]}.png', optimize=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for page in PAGES.values():
        render(page)
