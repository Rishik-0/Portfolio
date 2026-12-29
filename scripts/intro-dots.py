"""Rebuild the static hero artwork used before the portfolio script runs."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'public' / 'art'
DOT_DIAMETER = .70
CAP_HEIGHT = 19
LETTER_GAP = 4
WORD_GAP = 10
LINE_GAP = 5
STROKE_RADIUS = 1.25

# Each glyph is a set of centre lines. Curved sections use cubic control points.
GLYPHS = {
    'R': (14, [[(1, 17), (1, 1), (7, 1), (11, 1, 12, 3, 12, 5),
                 (12, 8, 10, 9, 7, 9), (1, 9)], [(7, 9), (12, 17)]]),
    'I': (3, [[(1, 1), (1, 17)]]),
    'S': (13, [[(11, 4), (11, 1, 8, 1, 6, 1), (3, 1, 1, 3, 1, 5),
                 (1, 10, 11, 7, 11, 13), (11, 16, 8, 17, 6, 17),
                 (3, 17, 1, 16, 1, 14)]]),
    'H': (13, [[(1, 1), (1, 17)], [(11, 1), (11, 17)], [(1, 9), (11, 9)]]),
    'K': (13, [[(1, 1), (1, 17)], [(11, 1), (1, 10), (11, 17)]]),
    'A': (14, [[(1, 17), (6.5, .9), (12, 17)], [(3, 11), (10, 11)]]),
    'J': (11, [[(9, 1), (9, 12), (9, 16, 7, 17, 5, 17), (2, 17, 1, 15, 1, 13)]]),
    'P': (14, [[(1, 17), (1, 1), (7, 1), (11, 1, 12, 3, 12, 5),
                 (12, 8, 10, 9, 7, 9), (1, 9)]]),
}


def segments(paths):
    for path in paths:
        previous = path[0]
        for mark in path[1:]:
            if len(mark) == 2:
                yield previous, mark
                previous = mark
                continue
            x, y = previous
            a, b, c, d, u, v = mark
            for i in range(1, 25):
                t = i / 24
                s = 1 - t
                point = (s**3*x + 3*s*s*t*a + 3*s*t*t*c + t**3*u,
                         s**3*y + 3*s*s*t*b + 3*s*t*t*d + t**3*v)
                yield previous, point
                previous = point


def distance_squared(x, y, start, end):
    ax, ay = start
    dx, dy = end[0]-ax, end[1]-ay
    t = max(0, min(1, ((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
    return (x-ax-t*dx)**2+(y-ay-t*dy)**2


def compose(line):
    dots, cursor = [], 0
    for i, word in enumerate(line.split()):
        if i:
            cursor += WORD_GAP - LETTER_GAP
        for letter in word:
            width, paths = GLYPHS[letter]
            strokes = list(segments(paths))
            for x in range(width):
                for y in range(CAP_HEIGHT):
                    if any(distance_squared(x, y, a, b) <= STROKE_RADIUS**2 for a, b in strokes):
                        dots.append((cursor+x, y))
            cursor += width + LETTER_GAP
    return dots, cursor - LETTER_GAP


def write(name, lines):
    shapes = [compose(line) for line in lines]
    width = max(line_width for _, line_width in shapes) + 2
    height = len(lines) * (CAP_HEIGHT+LINE_GAP) - LINE_GAP + 2
    dots = [(x+1+(width-2-line_width)//2+.5, y+1+row*(CAP_HEIGHT+LINE_GAP)+.5)
            for row, (shape, line_width) in enumerate(shapes) for x, y in shape]
    radius = DOT_DIAMETER/2
    circles = ''.join(f'<circle cx="{x:g}" cy="{y:g}" r="{radius:g}"/>' for x, y in dots)
    (ART / f'{name}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">'
        f'<g fill="#0c0c0c">{circles}</g></svg>\n')


if __name__ == '__main__':
    write('intro-name', ['RISHIK RAJ P'])
    write('intro-name-stack', ['RISHIK', 'RAJ P'])
