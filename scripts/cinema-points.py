"""Sample the existing cinematic plates and match their dots before shipping."""
import gzip
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ART = Path(__file__).resolve().parents[1] / 'public' / 'art'
PLATES = ('mountain', 'observation', 'kerala')
WIDTHS = {'light': (168, 150, 76), 'balanced': (296, 224, 106)}


def sample(name, width):
    image = Image.open(ART / f'{name}.webp').convert('L')
    height = round(width * image.height / image.width)
    pixel = np.asarray(image.resize((width, height), Image.Resampling.BOX), dtype=float)
    y, x = np.indices(pixel.shape, dtype=float)
    x, y = (x + .5) / width, (y + .5) / height
    if name == 'mountain':
        fade = np.clip(x / .13, 0, 1)
        fade *= np.clip((1 - x) / .07, 0, 1)
        tone = np.clip((248 - pixel) / 226, 0, 1)**.84 * fade
        # The existing terrain cloud carries the relief proxy used to group ridge layers.
        raw = np.frombuffer(gzip.decompress((ART / 'mountain.bin.gz').read_bytes()), np.uint8).reshape(-1, 5)
        u = (raw[:, 0].astype(int) << 4) | (raw[:, 2] >> 4)
        v = (raw[:, 1].astype(int) << 4) | (raw[:, 2] & 15)
        cells = v * height // 4096 * width + u * width // 4096
        weight = np.bincount(cells, minlength=width * height).reshape(tone.shape)
        relief = np.bincount(cells, weights=raw[:, 3] / 255, minlength=width * height).reshape(tone.shape)
        depth = np.divide(relief, weight, out=.74 * y + .24 * tone, where=weight > 0)
        # Rescale the occupied vertical extent so the foreground and mist take distinct paths.
        depth = np.clip((depth - .16) / .79, 0, 1)
    elif name == 'observation':
        u, v = (x - .51) * 1080 / 228, (y - .49) * 800 / 228
        distance = np.hypot(u, v)
        along = u * .927 - v * .375
        across = u * .375 + v * .927
        radius = np.hypot(along, across / .32)
        body = distance < 1.032
        rings = (radius > 1.34) & (radius < 2.29)
        ring_surface = rings & ((distance >= 1) | (across > 0))
        source = np.clip((pixel - 17) / 206, 0, 1)
        globe = source**.69
        # Radial bands use Saturn's own tilted plane. Keep Cassini's gap open
        # and preserve the separation between the bright front ring and globe.
        band = .91 + .09 * np.cos((radius - 1.34) * 41)
        cassini = 1 - .78 * np.exp(-((radius - 1.76) / .034)**2)
        ring = np.clip(source**.63 * 1.16 * band * cassini, 0, 1)
        tone = np.where(body, globe, 0)
        tone = np.where(ring_surface, np.maximum(tone, ring), tone)
        depth = np.where(body, .5 + .5 * np.sqrt(np.maximum(0, 1 - distance**2)), .48 + .42 * across)
    else:
        tone = np.clip((.970 - pixel / 255) / .52, 0, 1)**.8
        tone *= np.clip(tone / .14, 0, 1)
        depth = .22 + .58 * tone
    mask = tone > .027
    return np.column_stack((x[mask], y[mask], tone[mask], np.clip(depth[mask], 0, 1), np.zeros(mask.sum())))


def copies(points, count):
    """Extra tracks converge on the same cells and resolve to one disc per cell."""
    if len(points) == count:
        return points
    weight = .45 + points[:, 2]
    cumulative = np.cumsum(weight)
    steps = (np.arange(count - len(points)) + .5) * cumulative[-1] / (count - len(points))
    extra = points[np.searchsorted(cumulative, steps)].copy()
    extra[:, 4] = 1
    return np.concatenate((points, extra))


def partitions(points):
    """Match equal-population neighborhoods along alternating axes."""
    order = np.arange(len(points))

    def split(start, end, axis):
        view = order[start:end]
        order[start:end] = view[np.lexsort((points[view, 4], points[view, 1 - axis], points[view, axis]))]
        if end - start <= 12:
            return
        middle = (start + end) // 2
        split(start, middle, 1 - axis)
        split(middle, end, 1 - axis)

    split(0, len(points), 0)
    return order


def orbital_coordinates(planet):
    """Keep Saturn's ring azimuth and radial order in the accretion disk."""
    x, y = (planet[:, 0] - .51) * 1080 / 228, (planet[:, 1] - .49) * 800 / 228
    along, across = x * .927 - y * .375, x * .375 + y * .927
    radius = np.hypot(along, across / .32)
    ring = (np.hypot(x, y) >= 1.032) & (radius >= 1.34) & (radius <= 2.29)
    index = np.arange(len(planet)) + .5
    jitter = (index * .754877666) % 1
    angle = np.where(ring, np.arctan2(across / .32, along), np.arctan2(across, along))
    azimuth = (angle / (2 * np.pi) + .5 + (jitter - .5) * .012) % 1
    photon = ~ring & ((index * .618033989) % 1 < .40)
    disc = np.where(ring, (radius - 1.34) / .95, np.hypot(x, y)**1.4 * .81)
    orbit = np.where(photon, .195 * jitter, .2 + .8 * np.clip(disc + (jitter - .5) * .035, 0, 1))
    return azimuth, orbit


def pack(plates):
    count = max(map(len, plates))
    mountain, planet, map_points = [copies(points, count) for points in plates]
    order_mountain, order_planet = partitions(mountain), partitions(planet)
    planet[order_mountain] = planet[order_planet]
    order_planet, order_map = partitions(planet), partitions(map_points)
    map_points[order_planet] = map_points[order_map]
    result = np.empty((count, 3, 4), dtype='<u2')
    for i, plate in enumerate((mountain, planet, map_points)):
        result[:, i, :2] = np.round(plate[:, :2] * 65535)
        result[:, i, 2] = np.round(plate[:, 2] * 32767) + plate[:, 4] * 32768
        result[:, i, 3] = np.round(plate[:, 3] * 65535)
    # Reuse the unused depth channels. The original positions and tones stay intact.
    azimuth, orbit = orbital_coordinates(planet)
    result[:, 1, 3] = np.round(azimuth * 65535)
    result[:, 2, 3] = np.round(orbit * 65535)
    return result


def black_hole_still(data):
    """Project the same point orbits for reduced motion and the no-WebGL layout."""
    planet, kerala = data[:, 1], data[:, 2]
    visible = (planet[:, 2] < 32768) | (kerala[:, 2] < 32768)
    angle = (planet[visible, 3] / 65535 - .5) * 2 * np.pi
    orbit = kerala[visible, 3] / 65535
    photon = orbit < .2
    span = np.clip((orbit - .2) / .8, 0, 1)
    radius = np.where(photon, 1.022 + .055 * orbit / .2, 1.16 + 2.42 * span)
    depth = np.sin(angle)
    x = radius * np.cos(angle)
    y = radius * depth * np.where(photon, 1, .235)
    impact = np.hypot(x, y)
    back = np.clip((.08 - depth) / .52, 0, 1)
    back = back * back * (3 - 2 * back)
    bent = .5 * (impact + np.sqrt(impact**2 + 4 * 1.04))
    lens = 1 + (bent / impact - 1) * back * np.where(photon, 0, 1)
    lens *= np.where(photon, 1, 1 / (1 - .035 * depth * radius))
    x, y = x * lens, y * lens
    light = np.where(photon, 235, 178 - 69 * span + 20 * depth)
    groups = {}
    for i in np.flatnonzero(np.hypot(x, y) > 1.04)[::3]:
        xx = 540 + 130 * (x[i] * .971 + y[i] * .238)
        yy = 400 + 130 * (y[i] * .971 - x[i] * .238)
        tone = int(light[i] / 8) * 8
        size = 1.4 if photon[i] else 1.2
        path = f'M{xx-size:.1f} {yy:.1f}a{size} {size} 0 1 0 {2*size} 0a{size} {size} 0 1 0 -{2*size} 0z'
        groups.setdefault(tone, []).append(path)
    paths = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 800">']
    for tone, circles in sorted(groups.items()):
        paths.append(f'<path fill="#{tone:02x}{tone:02x}{tone:02x}" d="{"".join(circles)}"/>')
    (ART / 'black-hole.svg').write_text(''.join(paths) + '</svg>\n')


def skills_wordmark():
    size = 560
    font = ImageFont.truetype(str(ART.parent / 'type' / 'BigShouldersDisplay-Black.woff2'), size)
    label = 'SKILLS'
    tracking = -size * .01
    width = int(font.getlength(label, features=['-kern'])) + size
    bitmap = Image.new('L', (width, size * 2))
    draw = ImageDraw.Draw(bitmap)
    cursor = size // 2
    for letter in label:
        draw.text((cursor, size), letter, font=font, anchor='ls', fill=255)
        cursor += font.getlength(letter) + tracking
    bounds = bitmap.getbbox()
    ink = np.asarray(bitmap.crop(bounds))
    height, width = ink.shape
    pitch = size * .039
    circles = [(x, y, pitch * .45)
               for y in np.arange(pitch * .5, height, pitch)
               for x in np.arange(pitch * .5, width, pitch)
               if ink[int(y), int(x)] > 127]
    dots = np.asarray(circles)
    return np.column_stack((dots[:, 0] / width, dots[:, 1] / height, np.ones(len(dots)),
                            dots[:, 2] / width, np.zeros(len(dots))))


def pack_skills(tier, columns, glyph):
    with Image.open(ART / 'portfolio-index-tone.webp') as poster:
        rows = round(columns * poster.height / poster.width)
        tone = np.asarray(poster.convert('L').resize((columns, rows), Image.Resampling.BOX), dtype=float)
    strength = np.clip((tone - 17) / 209, 0, 1)**.74
    row, column = np.nonzero(strength > .024)
    x, y, light = (column + .5) / columns, (row + .5) / rows, strength[row, column]
    depth = .12 + .56 * y + .23 * light
    source = np.column_stack((x, y, light, depth, np.zeros(len(x))))
    target = copies(glyph, len(source))
    target[partitions(source)] = target[partitions(target)]
    result = np.empty((len(source), 2, 4), dtype='<u2')
    for i, plate in enumerate((source, target)):
        result[:, i, :2] = np.round(plate[:, :2] * 65535)
        result[:, i, 2] = np.round(plate[:, 2] * 32767) + plate[:, 4] * 32768
        result[:, i, 3] = np.round(plate[:, 3] * 65535)
    (ART / f'skills-{tier}.bin.gz').write_bytes(gzip.compress(result.tobytes(), mtime=0))


if __name__ == '__main__':
    if '--skills' in sys.argv:
        glyph = skills_wordmark()
        pack_skills('light', 110, glyph)
        pack_skills('balanced', 176, glyph)
    else:
        for tier, widths in WIDTHS.items():
            data = pack([sample(name, width) for name, width in zip(PLATES, widths, strict=True)])
            (ART / f'cinema-{tier}.bin.gz').write_bytes(gzip.compress(data.tobytes(), mtime=0))
            if tier == 'balanced':
                black_hole_still(data)
