#!/usr/bin/env python3
"""Makes the book.css line of a new colour scheme (Python 3, no extra packages).

    python3 _system/design/palette.py <key> "<Book>" "<colour name>" <accent #RRGGBB>
    e.g.  python3 _system/design/palette.py mac "Macroeconomics" "dark blue" "#23508F"

Choose an accent that fits the subject's topic and is not close to the other books' colours
(see the table in CLAUDE.md). The accent must reach 4.5:1 contrast with white; the script checks it,
derives the other shades (strong, tint, line, dark mode) and prints the line to paste into
section 1 of book.css. Then add the book to the table in CLAUDE.md and rebuild sample.html."""
import colorsys, sys

PAPER_DARK = '#14181E'

def rgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

def hexa(c):
    return '#%02X%02X%02X' % tuple(max(0, min(255, round(x * 255))) for x in c)

def lum(c):
    f = lambda x: x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
    r, g, b = (f(x) for x in c); return 0.2126 * r + 0.7152 * g + 0.0722 * b

def contrast(a, b):
    la, lb = lum(rgb(a)), lum(rgb(b)); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)

def mix(a, b, t):          # t of a, 1 - t of b
    return hexa(tuple(t * x + (1 - t) * y for x, y in zip(rgb(a), rgb(b))))

def line(key, book, colour, acc):
    acc = acc.upper()
    if contrast(acc, '#FFFFFF') < 4.5:
        sys.exit(f'{acc} is too light: contrast with white {contrast(acc, "#FFFFFF"):.1f} < 4.5 — choose a darker accent')
    h, l, s = colorsys.rgb_to_hls(*rgb(acc))
    s2 = s if s < 0.25 else min(max(s, 0.45), 0.62)          # keep greys grey
    dacc, L = acc, l
    while contrast(dacc, PAPER_DARK) < 5.6 and L < 0.95:
        L += 0.01; dacc = hexa(colorsys.hls_to_rgb(h, L, s2))
    warm = h * 360 < 45 or h * 360 > 330
    v = dict(a_l=acc, as_l=mix(acc, '#000000', 0.74), at_l=mix(acc, '#FFFFFF', 0.08), aln_l=mix(acc, '#FFFFFF', 0.30),
             a_d=dacc, as_d=mix(acc, '#000000', 0.80), at_d=mix(dacc, PAPER_DARK, 0.12), aln_d=mix(dacc, PAPER_DARK, 0.38),
             deco='#2BA39C' if warm else '#EFA43A')
    return (f'[data-pal="{key}"]{{--a-l:{v["a_l"]};--as-l:{v["as_l"]};--at-l:{v["at_l"]};--aln-l:{v["aln_l"]};'
            f'--a-d:{v["a_d"]};--as-d:{v["as_d"]};--at-d:{v["at_d"]};--aln-d:{v["aln_d"]};--deco:{v["deco"]}}} /* {book} · {colour} */')

if __name__ == '__main__':
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    print(line(*sys.argv[1:]))
