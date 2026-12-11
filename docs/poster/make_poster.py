#!/usr/bin/env python3
"""Generate the Akasha knowledge base poster as SVG.

Run from anywhere:
    python docs/poster/make_poster.py

The script writes akasha-poster.svg next to itself. Render that SVG to PNG
with a headless browser at 1080x1440. Use a 2x device scale factor for print.
"""
import math
from pathlib import Path

W, H = 1080, 1440

PAPER = "#f3ecdc"
INK = "#1e2732"
GOLD = "#a77b2d"
VERMILION = "#a8382a"
MUTED = "#6f6a5c"

SANS = "'Noto Sans SC','Microsoft YaHei',sans-serif"
SONG = "'Noto Serif SC','Songti SC','SimSun','STSong',serif"
SERIF = "'Georgia Pro',Georgia,'Times New Roman',serif"
MONO = "'Consolas','SFMono-Regular',monospace"
KAI = "'KaiTi','STKaiti',serif"


def esc(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=16, fill=INK, family=SANS, weight=400,
         anchor="middle", spacing=None, opacity=None):
    attrs = [
        f'x="{x}"', f'y="{y}"', f'font-family="{family}"',
        f'font-size="{size}"', f'fill="{fill}"',
        f'font-weight="{weight}"', f'text-anchor="{anchor}"',
    ]
    if spacing is not None:
        attrs.append(f'letter-spacing="{spacing}"')
    if opacity is not None:
        attrs.append(f'opacity="{opacity}"')
    return f'<text {" ".join(attrs)}>{esc(s)}</text>'


def line(x1, y1, x2, y2, stroke, width=1, opacity=1, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" '
            f'stroke-width="{width}" opacity="{opacity}"{d}/>')


def curve(x1, y1, qx, qy, x2, y2, stroke, width=1, opacity=1, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<path d="M {x1} {y1} Q {qx} {qy} {x2} {y2}" fill="none" '
            f'stroke="{stroke}" stroke-width="{width}" opacity="{opacity}"{d}/>')


def star4(x, y, r, fill, opacity=1):
    return (f'<path d="M {x} {y-r} L {x+r*0.16} {y-r*0.16} L {x+r} {y} '
            f'L {x+r*0.16} {y+r*0.16} L {x} {y+r} L {x-r*0.16} {y+r*0.16} '
            f'L {x-r} {y} L {x-r*0.16} {y-r*0.16} Z" fill="{fill}" opacity="{opacity}"/>')


ORBIT = 240
LABEL_ORBIT = 145
NODE_SCALE = 0.62

CLUSTERS = [
    dict(name="FRONTEND", label="前端", angle=292.5,
         nodes=[(0, 0), (52, -28), (92, 2), (56, 44), (-6, 30), (-44, -10)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4)],
         bright=[2, 5]),
    dict(name="BACKEND", label="后端", angle=337.5,
         nodes=[(0, 0), (46, -34), (88, -8), (64, 38), (8, 48), (-40, 12)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4)],
         bright=[5, 2]),
    dict(name="DATABASE", label="数据库", angle=22.5,
         nodes=[(0, 0), (44, 28), (86, 8), (58, 50), (0, 36), (-42, 0), (24, -46)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4), (0, 6), (6, 2)],
         bright=[6, 4]),
    dict(name="BUSINESS", label="业务", angle=67.5,
         nodes=[(0, 0), (50, -26), (88, 6), (54, 46), (-4, 34), (-38, -4)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4)],
         bright=[2, 5]),
    dict(name="OPS", label="运维", angle=112.5,
         nodes=[(0, 0), (46, 26), (84, -4), (48, -42), (-6, -30), (-34, 4)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4)],
         bright=[2, 5]),
    dict(name="ARCHITECTURE", label="架构", angle=157.5,
         nodes=[(0, 0), (46, -32), (88, -6), (62, 40), (6, 50), (-40, 12)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4)],
         bright=[2, 5]),
    dict(name="ALGORITHM", label="算法", angle=202.5,
         nodes=[(0, 0), (48, 22), (78, -14), (34, -46), (-18, -30), (-40, 6), (8, 50)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4), (1, 6), (6, 2)],
         bright=[2, 5]),
    dict(name="AI", label="人工智能", angle=247.5,
         nodes=[(0, 0), (42, -34), (86, -8), (52, 42), (-2, 28), (-36, -6)],
         edges=[(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4)],
         bright=[2, 5]),
]


def build():
    cx, cy, r = 540, 620, 380

    defs = f"""
    <radialGradient id="paperbg" cx="50%" cy="42%" r="75%">
      <stop offset="0" stop-color="#f8f2e4"/>
      <stop offset="0.7" stop-color="{PAPER}"/>
      <stop offset="1" stop-color="#e7dcc4"/>
    </radialGradient>
    <radialGradient id="vignette" cx="50%" cy="50%" r="62%">
      <stop offset="0.6" stop-color="#3c3320" stop-opacity="0"/>
      <stop offset="1" stop-color="#3c3320" stop-opacity="0.12"/>
    </radialGradient>
    """

    s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
         f'viewBox="0 0 {W} {H}"><defs>{defs}</defs>']
    s.append(f'<rect width="{W}" height="{H}" fill="url(#paperbg)"/>')
    s.append(f'<rect width="{W}" height="{H}" fill="url(#vignette)"/>')

    # masthead
    s.append(line(80, 62, 1000, 62, INK, 0.8, 0.5))
    s.append(text(540, 92, "PLATE I  ·  AKASHIC KNOWLEDGE ATLAS  ·  MMXXVI",
                  13, MUTED, MONO, 400, "middle", 4))
    s.append(line(80, 112, 1000, 112, INK, 0.5, 0.25))

    # chart rings
    s.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="1.3" opacity="0.85"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="{r-12}" fill="none" stroke="{GOLD}" stroke-width="0.8" opacity="0.8"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="180" fill="none" stroke="{INK}" stroke-width="0.7" '
             'opacity="0.18" stroke-dasharray="1 7"/>')

    # ticks every 5 degrees, longer every 15
    for deg in range(0, 360, 5):
        a = math.radians(deg)
        outer = r - 12
        inner = r - (26 if deg % 15 == 0 else 18)
        s.append(line(round(cx + outer * math.cos(a), 2), round(cy + outer * math.sin(a), 2),
                      round(cx + inner * math.cos(a), 2), round(cy + inner * math.sin(a), 2),
                      INK, 0.9 if deg % 15 == 0 else 0.6, 0.45))

    # radial hairlines
    for deg in range(0, 360, 30):
        a = math.radians(deg)
        s.append(line(round(cx + 180 * math.cos(a), 2), round(cy + 180 * math.sin(a), 2),
                      round(cx + (r - 28) * math.cos(a), 2), round(cy + (r - 28) * math.sin(a), 2),
                      INK, 0.6, 0.12))

    # ring inscription
    s.append(f'<path id="ringtext" d="M 159 481 A 405 405 0 0 1 921 481" fill="none"/>')
    s.append(f'<text font-family="{MONO}" font-size="13" fill="{MUTED}" letter-spacing="5">'
             '<textPath href="#ringtext" startOffset="50%" text-anchor="middle">'
             'AKASHA · KNOWLEDGE BASE · 阿卡夏知识库</textPath></text>')

    # centre rosette
    s.append(f'<circle cx="{cx}" cy="{cy}" r="92" fill="none" stroke="{INK}" stroke-width="0.7" '
             'opacity="0.3" stroke-dasharray="2 5"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="64" fill="none" stroke="{GOLD}" stroke-width="0.9" opacity="0.7"/>')
    pts = []
    for i in range(16):
        a = math.radians(-90 + i * 22.5)
        rad = 46 if i % 2 == 0 else 15
        pts.append(f"{cx + rad * math.cos(a):.2f},{cy + rad * math.sin(a):.2f}")
    s.append(f'<polygon points="{" ".join(pts)}" fill="{GOLD}" fill-opacity="0.14" '
             f'stroke="{GOLD}" stroke-width="1"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="3.2" fill="{INK}"/>')

    # constellations
    pos = {}
    for c in CLUSTERS:
        a = math.radians(c["angle"])
        bx = cx + ORBIT * math.cos(a)
        by = cy + ORBIT * math.sin(a)
        pts = [(ox * NODE_SCALE, oy * NODE_SCALE) for ox, oy in c["nodes"]]
        for na, nb in c["edges"]:
            ax, ay = pts[na]
            bx2, by2 = pts[nb]
            s.append(line(round(bx + ax, 2), round(by + ay, 2),
                          round(bx + bx2, 2), round(by + by2, 2), GOLD, 0.9, 0.75))
        for i, (ox, oy) in enumerate(pts):
            x, y = bx + ox, by + oy
            pos[(c["name"], i)] = (x, y)
            if i in c["bright"]:
                s.append(star4(round(x, 2), round(y, 2), 6, GOLD, 0.95))
                s.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="1.8" fill="{PAPER}"/>')
            else:
                s.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="5" fill="none" stroke="{GOLD}" '
                         'stroke-width="0.8" opacity="0.6"/>')
                s.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="2.2" fill="{INK}"/>')
        lx = cx + LABEL_ORBIT * math.cos(a)
        ly = cy + LABEL_ORBIT * math.sin(a)
        s.append(text(round(lx, 1), round(ly + 4, 1), c["label"], 21, INK, SONG, 400, "middle", 3))
        s.append(text(round(lx, 1), round(ly + 21, 1), c["name"], 9, MUTED, MONO, 400, "middle", 1.2))

    # relations between bright stars
    styles = {
        "prereq": (GOLD, 1.1, 0.65, None),
        "related": (GOLD, 1.0, 0.55, "7 5"),
        "compare": (INK, 1.0, 0.5, "2 4"),
        "applies": (INK, 1.0, 0.5, "8 4 2 4"),
    }
    relations = [
        ("FRONTEND", 2, "BACKEND", 5, "compare"),
        ("BACKEND", 2, "DATABASE", 6, "prereq"),
        ("DATABASE", 4, "BUSINESS", 2, "related"),
        ("BUSINESS", 5, "OPS", 2, "applies"),
        ("OPS", 5, "ARCHITECTURE", 2, "related"),
        ("ARCHITECTURE", 5, "ALGORITHM", 5, "prereq"),
        ("ALGORITHM", 5, "AI", 5, "related"),
        ("AI", 2, "FRONTEND", 5, "compare"),
    ]
    by_name = {c["name"]: c for c in CLUSTERS}
    for an, ai, bn, bi, kind in relations:
        ca, cb = by_name[an], by_name[bn]
        da = ((cb["angle"] - ca["angle"] + 180) % 360) - 180
        mid = math.radians(ca["angle"] + da / 2)
        qx = cx + 320 * math.cos(mid)
        qy = cy + 320 * math.sin(mid)
        stroke, width, opacity, dash = styles[kind]
        s.append(curve(*pos[(an, ai)], round(qx, 1), round(qy, 1), *pos[(bn, bi)],
                       stroke, width, opacity, dash))

    # cardinal degrees
    for label, deg in (("0°", 270), ("90°", 0), ("180°", 90), ("270°", 180)):
        a = math.radians(deg)
        x = cx + 344 * math.cos(a)
        y = cy + 344 * math.sin(a)
        s.append(text(round(x, 1), round(y + 3.5, 1), label, 9, MUTED, MONO, 400, "middle", 1, 0.6))

    # title
    s.append(text(540, 1112, "AKASHA", 84, INK, SERIF, 400, "middle", 24))
    s.append(text(540, 1160, "阿卡夏知识库", 26, INK, SONG, 300, "middle", 12, 0.9))
    s.append(text(540, 1210, "万知如星，以图相连", 22, MUTED, KAI, 400, "middle", 6))

    # legend
    def swatch(x, dash, label):
        color = GOLD if dash in (None, "7 5") else INK
        out = [line(x, 1252, x + 34, 1252, color, 1.2, 0.9, dash)]
        out.append(text(x + 44, 1257, label, 13, MUTED, SONG, 400, "start", 2))
        return "".join(out)

    s.append(swatch(292, None, "前置"))
    s.append(swatch(452, "7 5", "相关"))
    s.append(swatch(612, "2 4", "对比"))
    s.append(swatch(772, "8 4 2 4", "应用"))

    # seal
    s.append(f'<g transform="translate(884 1124) rotate(-6)">'
             f'<rect x="-29" y="-29" width="58" height="58" rx="6" fill="{VERMILION}" opacity="0.92"/>'
             '<rect x="-23" y="-23" width="46" height="46" rx="3" fill="none" '
             f'stroke="{PAPER}" stroke-width="0.8" opacity="0.75"/>'
             f'<text x="0" y="12" text-anchor="middle" font-family="{KAI}" '
             f'font-size="30" fill="{PAPER}">知</text></g>')

    # footer
    s.append(text(540, 1320, "前端  ·  后端  ·  数据库  ·  业务  ·  运维  ·  架构  ·  算法  ·  人工智能",
                  12.5, INK, SONG, 400, "middle", 2, 0.8))
    s.append(text(540, 1352, "AKASHA-KNOWLEDGE-BASE", 12, GOLD, MONO, 400, "middle", 4))
    s.append(text(540, 1382, "个人技术知识图谱  ·  MARKDOWN + YAML  →  GITHUB PAGES",
                  10.5, MUTED, SANS, 400, "middle", 2))
    s.append("</svg>")
    return "".join(s)


if __name__ == "__main__":
    out = Path(__file__).with_name("akasha-poster.svg")
    out.write_text(build(), encoding="utf-8")
    print(out)
