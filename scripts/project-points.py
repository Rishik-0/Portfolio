"""Match the project's existing tone prints for scroll-driven point transitions."""
import gzip
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parents[1] / 'public' / 'art'
PROJECTS = ('auranr', 'melofi', 'unix-shell', 'portfolio')


def plate(name):
    file='auranr-device.webp' if name=='auranr' else f'{name}-index-tone.webp'
    with Image.open(ART / file) as image:
        pixels = np.asarray(image.convert('L').resize((164, 92), Image.Resampling.BOX), dtype=float)
    strength = np.clip((pixels - 17) / 209, 0, 1)**.70
    if name=='melofi':
        yy,xx=np.indices(strength.shape)
        radial=np.hypot((xx+.5)*1280/164-640,(yy+.5)*720/92-360)
        strength[radial>95]=0
    y, x = np.nonzero(strength > .035)
    points=np.column_stack(((x+.5)/164, (y+.5)/92, strength[y, x], np.zeros(len(x))))
    if name=='melofi':
        grooves=[]
        shared=range(108,271,27)
        for radius in [r for r in range(99,325,9) if r not in shared]+[325]:
            t=np.linspace(0,np.pi*2,round(radius*.87),endpoint=False)
            gloss=np.maximum(0,np.cos(t-1.1))**11
            tone=(.15+.19*gloss+.041*np.cos(radius*.18))*np.ones_like(t)
            if radius==325:
                tone*=1.5
            grooves.append(np.column_stack((
                (640+radius*np.cos(t))/1280,(360+radius*np.sin(t))/720,tone,np.zeros_like(t)
            )))
        points=np.concatenate((points,*grooves))
    return points


def spread(points, count):
    if len(points) == count:
        return points
    index = np.floor((np.arange(count)+.5)*len(points)/count).astype(int)
    result = points[index].copy()
    result[:, 2] /= np.sqrt(np.bincount(index)[index])
    return result


def spatial_order(points):
    order = np.arange(len(points))

    def split(first, last, axis):
        group = order[first:last]
        order[first:last] = group[np.argsort(points[group, axis], kind='stable')]
        if last - first > 8:
            middle = (first + last)//2
            split(first, middle, 1-axis)
            split(middle, last, 1-axis)

    split(0, len(points), 1)
    return order


def matched_grooves():
    # The same angle lands on the elliptical signal and on a vinyl groove.
    with Image.open(ART/'auranr-device.webp') as im:
        mask=np.asarray(im.getchannel('A'))/255
    rings=[]
    for ring,radius in enumerate(range(108,271,27)):
        theta=np.linspace(0,np.pi*2,round(radius*.96),endpoint=False)
        c,s=np.cos(theta),np.sin(theta)
        orbit=145+ring*51
        ax,ay=684+orbit*c,400+orbit*(.4*s-.16*c)
        vx,vy=640+radius*c,360+radius*s
        visible=1-mask[ay.astype(int),ax.astype(int)]
        audio=(.28+.16*(s*.5+.5))*visible
        gloss=.32+.46*np.maximum(0,np.cos(theta-1.1))**10
        tag=np.ones_like(c)
        row=np.floor((vy/720)*19)/19
        rings.append(np.stack((
            np.column_stack((ax/1280,ay/720,audio,tag)),
            np.column_stack((vx/1280,vy/720,gloss,tag)),
            np.column_stack((.58+.16*c,row,np.zeros_like(c),tag)),
            np.column_stack((vx/1280,row,np.zeros_like(c),tag)),
        ),axis=1))
    return np.concatenate(rings)


if __name__ == '__main__':
    plates = [plate(name) for name in PROJECTS]
    count = max(map(len, plates))
    ordered = [spread(points[spatial_order(points)],count) for points in plates]
    geometry=np.concatenate((np.stack(ordered,axis=1),matched_grooves()))
    packed = np.round(geometry*65535).astype('<u2')
    # Shuffle rows together so the Light tier can draw a representative prefix.
    packed = packed[np.random.default_rng(72).permutation(len(packed))]
    (ART/'project-flow.bin.gz').write_bytes(gzip.compress(packed.tobytes(), mtime=0))
