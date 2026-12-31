"""Regenerate the original 1200×630 preview artwork (Pillow with WOFF2 support)."""
import json
import re
import subprocess
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PAGES = json.loads((ROOT / "server/share-pages.json").read_text())
OUT = ROOT / "public/assets/share"
BRAND = dict(re.findall(r"--brand-([a-z-]+):\s*(#[0-9a-f]{6});", (ROOT / "src/_brand.scss").read_text()))
SLATE, PAPER, MUTED, OCHRE, TINT, LINE, AMBER = (
    BRAND[key] for key in ("slate", "birch", "on-slate-muted", "ochre", "lichen-tint", "art-line", "amber-light")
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
    def line(points, fill=SLATE, width=4):
        d.line([coords(p) for p in points], fill=fill, width=width * SCALE, joint="curve")
    def rounded(rectangle, radius=18, fill=PAPER, outline=SLATE, width=4):
        d.rounded_rectangle(coords(rectangle), radius=radius*SCALE, fill=fill, outline=outline, width=width*SCALE)
    def circle(x, y, r, fill=SLATE, outline=None, width=4):
        d.ellipse(coords((x-r, y-r, x+r, y+r)), fill=fill, outline=outline, width=width*SCALE)
    def polygon(points, fill):
        d.polygon([coords(p) for p in points], fill=fill)

    # Decorative contour lines evoke the homepage's trail artwork.
    for offset in range(-130, 701, 52):
        line([(744, offset), (800, offset+26), (850, offset+18), (905, offset+50),
              (960, offset+84), (1040, offset+47), (1100, offset+27), (1200, offset+65)], LINE, 1)
    rounded((765, 124, 1142, 505), 28, TINT, LINE, 2)
    circle(953, 313, 143, PAPER, SLATE, 2)
    if kind == "home":
        # A compass rose and meandering trail signify exploration.
        line([(839, 362), (889, 367), (907, 322), (957, 335), (1006, 279), (1068, 268)], OCHRE, 7)
        circle(839, 362, 10, OCHRE)
        circle(1068, 268, 10, OCHRE)
        polygon([(953, 174), (975, 258), (953, 245), (931, 258)], SLATE)
        polygon([(953, 452), (931, 370), (953, 382), (975, 370)], SLATE)
        line([(823, 312), (846, 312)], SLATE, 4)
        line([(1060, 312), (1083, 312)], SLATE, 4)
    elif kind == "venues":
        # Abstract folded map with deliberately non-geographic markings.
        polygon([(823,238),(902,210),(983,238),(1078,210),(1078,383),(983,409),(902,381),(823,409)], TINT)
        line([(823,238),(902,210),(983,238),(1078,210),(1078,383),(983,409),(902,381),(823,409),(823,238)])
        line([(902,210),(902,381)])
        line([(983,238),(983,409)])
        for x,y in [(859,288),(951,275),(1025,324)]:
            polygon([(x-15,y),(x+15,y),(x,y+27)], OCHRE)
            circle(x,y,17,OCHRE)
            circle(x,y,6,PAPER)
    elif kind == "hosting":
        rounded((830, 230, 1076, 394), 14)
        line([(830,264),(1076,264)])
        for x in [853,873,893]:
            circle(x,247,4,OCHRE)
        line([(856,299),(925,299)], OCHRE, 8)
        line([(856,323),(964,323)], SLATE, 5)
        line([(856,341),(944,341)], SLATE, 5)
        rounded((980,291,1053,365), 9, TINT, LINE, 2)
        line([(1000,329),(1018,345),(1038,310)], OCHRE, 5)
    elif kind == "projects":
        rounded((855,215,1050,373), 10, TINT)
        rounded((830,253,1076,415), 12)
        polygon([(847,391),(906,310),(942,356),(986,298),(1059,391)], TINT)
        line([(847,391),(906,310),(942,356),(986,298),(1059,391)], SLATE, 4)
        circle(1030,290,13,OCHRE)
    elif kind == "archive":
        rounded((837,235,1069,395), 12, TINT)
        line([(953,235),(953,395)], SLATE, 4)
        for y in [276,300,324,348]:
            line([(860,y),(932,y)], LINE, 4)
            line([(974,y),(1046,y)], LINE, 4)
        polygon([(1006,235),(1032,235),(1032,290),(1019,278),(1006,290)], OCHRE)
    elif kind == "contact":
        rounded((830,250,1076,380), 12)
        line([(831,258),(953,336),(1075,258)], SLATE, 5)
        line([(831,375),(908,319)], OCHRE, 4)
        line([(1074,375),(999,319)], OCHRE, 4)
        circle(953,336,13,OCHRE)


def render(page, emblem):
    image = Image.new("RGB", (1200*SCALE, 630*SCALE), TINT)
    artwork(image, page["image"])
    draw = ImageDraw.Draw(image)
    draw.rectangle((0,0,726*SCALE,630*SCALE), fill=SLATE)
    def text(x, y, label, name, size, color, weight=None):
        draw.text((x*SCALE,y*SCALE), label, font=make_font(name,size,weight), fill=color, anchor="lt")
    image.paste(emblem, (64*SCALE,45*SCALE), emblem)
    text(140,55,"LARPs.dk","crimson-pro",50,PAPER,650)
    draw.rectangle((64*SCALE,124*SCALE,135*SCALE,129*SCALE), fill=AMBER)
    text(64,158,page["label"],"lato-bold",21,AMBER)
    size = 76
    while max(make_font("crimson-pro",size,650).getlength(s) for s in page["heading"]) > 610*SCALE:
        size -= 2
    for i, heading in enumerate(page["heading"]):
        text(60,220+i*79,heading,"crimson-pro",size,PAPER,650)
    for i, caption in enumerate(page["caption"]):
        text(64,406+i*37,caption,"lato-regular",29,MUTED)
    text(64,557,"Et fællesskabsprojekt fra Not A Hero","lato-bold",22,PAPER)
    image.resize((1200,630),Image.Resampling.LANCZOS).save(OUT / f'{page["image"]}.png', optimize=True)


def build_emblem_assets(work):
    """Use the precise approved Stitch geometry, with a Birch field for dark surfaces."""
    public = ROOT / "public/assets/brand/connected-stories-v1"
    ns = "http://www.w3.org/2000/svg"
    ET.register_namespace("", ns)
    favicon = ET.parse(public / "larps-icon.svg")
    favicon.getroot().insert(0, ET.Element(f"{{{ns}}}rect", {
        "width": "64", "height": "64", "rx": "10", "fill": PAPER
    }))
    ET.indent(favicon, space="  ")
    favicon.write(public / "favicon.svg", encoding="unicode")
    png = Path(work) / "favicon-512.png"
    subprocess.run(["inkscape", str(public / "favicon.svg"), "--export-width=512",
                    "--export-height=512", f"--export-filename={png}"], check=True)
    master = Image.open(png).convert("RGBA")
    master.save(public / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    master.resize((180, 180), Image.Resampling.LANCZOS).save(public / "apple-touch-icon.png", optimize=True)
    return master.resize((62*SCALE, 62*SCALE), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as work:
        emblem = build_emblem_assets(work)
        for page in PAGES.values():
            render(page, emblem)
