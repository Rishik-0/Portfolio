"""Build the optical scenes and exact Geist glyph art from the shipped OFL face."""
from pathlib import Path
import re
import numpy as np
from PIL import Image, ImageDraw
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen

root = Path(__file__).resolve().parents[1]
out = root / 'public/art'
font = TTFont(root / 'public/type/GeistPixel-Circle.woff2')
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()

def line(text):
    advance, elements, bounds = 0, [], []
    for char in text:
        glyph = glyphs[cmap[ord(char)]]
        pen, box = SVGPathPen(glyphs), BoundsPen(glyphs)
        glyph.draw(pen)
        glyph.draw(box)
        if box.bounds:
            x0, y0, x1, y1 = box.bounds
            bounds.append((advance+x0, -y1, advance+x1, -y0))
            elements.append(f'<path transform="translate({advance}) scale(1 -1)" d="{pen.getCommands()}"/>')
        advance += glyph.width
    return ''.join(elements), (min(b[0] for b in bounds), min(b[1] for b in bounds),
        max(b[2] for b in bounds), max(b[3] for b in bounds))

def wordmark(filename, lines):
    marks = [line(text) for text in lines]
    width = max(bounds[2]-bounds[0] for _,bounds in marks)+24
    height, parts, first, dots = 12, [], None, []
    for paths,(left,top,right,bottom) in marks:
        x, y = (width-right+left)/2-left, height-top
        if first is None:
            first=(x,y)
        parts.append(f'<g transform="translate({x} {y})">{paths}</g>')
        for offset, path in re.findall(r'<path transform="translate\(([^)]+)\) scale\(1 -1\)" d="([^"]+)"', paths):
            # Each Circle outline starts at its lowest point and goes to the left tangent.
            for cx, base, tangent in re.findall(r'M(-?[\d.]+) (-?[\d.]+)Q(-?[\d.]+) ', path):
                radius = float(cx)-float(tangent)
                dots.append((x+float(offset)+float(cx), y-float(base)-radius, radius))
        height += bottom-top+140
    height -= 128
    (out/filename).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}"><g fill="#111112">{"".join(parts)}</g></svg>\n')
    (out/filename).with_suffix('.dots').write_bytes(
        (np.asarray(dots, dtype='<f4') / np.asarray([width,height,width], dtype='<f4')).tobytes())
    return width,height,first

rw,rh,origin=wordmark('geist-r.svg',['R'])
metrics=[]
for filename,lines in [('geist-name.svg',['RISHIK RAJ P']),('geist-name-stack.svg',['RISHIK','RAJ P'])]:
    w,h,xy=wordmark(filename,lines)
    metrics.append((w/h,(xy[0]-origin[0])/w,(xy[1]-origin[1])/w,rw/w,rh/w))
(root/'src/wordmark.ts').write_text(f'export const wordmarks = {metrics!r} as const;\n'.replace('(', '[').replace(')', ']'))

# Directional light, a soft atmospheric limb, and separately shaded ring gaps.
w,h=1080,800
yy,xx=np.indices((h,w))
x=(xx-w*.51)/228
y=(yy-h*.49)/228
u=x*.927-y*.375
v=x*.375+y*.927
distance=np.hypot(x,y)
z=np.sqrt(np.maximum(0,1-distance**2))
light=np.maximum(0,(-x*.47-y*.49+z*.67))
latitude=y*.91+x*.13+z*.30
bands=.80+.075*np.sin(latitude*32+.28*np.sin(x*6))+.026*np.cos(latitude*118)+.024*np.sin(latitude*57+x*2)
surface=(.075+light*.81)*bands+.10*np.maximum(0,1.2-distance)*light
limb=(.035+.09*np.maximum(0,-y))*np.exp(-np.maximum(0,distance-1)*105)
rings=np.hypot(u,v/.32)
ring_detail=(.51+.18*np.sin(rings*56)+.10*np.sin(rings*157)+.05*np.cos(rings*380))
gaps=1-.95*np.exp(-((rings-1.76)/.027)**2)-.65*np.exp(-((rings-1.48)/.014)**2)
ring=(rings>1.34)*(rings<2.29)*np.clip(gaps,0,1)*np.clip(ring_detail,0,1)*(.88-.19*u)
ring*= np.where((u>.24)&(v<0),.70,1)
tone=np.where(distance<1,surface,limb)
tone=np.where((distance>=1)|(v>0),np.maximum(tone,ring),tone)
rng=np.random.default_rng(74)
star=Image.new('L',(w,h))
draw=ImageDraw.Draw(star)
for sx,sy,s in zip(rng.integers(35,w-35,130),rng.integers(35,h-35,130),rng.integers(25,86,130)):
    draw.ellipse((sx-1,sy-1,sx+1,sy+1),fill=int(s))
tone=np.maximum(tone,np.asarray(star)/255)
Image.fromarray(np.uint8(16+np.clip(tone,0,1)*232)).save(out/'observation.webp',quality=91)

# Render a continuous trefoil ribbon with the back and front faces separately lit.
a=np.linspace(0,2*np.pi,381)
along=np.stack(((1.28+.47*np.cos(3*a))*np.cos(2*a),(1.28+.47*np.cos(3*a))*np.sin(2*a),.49*np.sin(3*a)),axis=1)
tangent=np.gradient(along,axis=0)
tangent/=np.linalg.norm(tangent,axis=1,keepdims=True)
side=np.cross(tangent,[0,0,1]); side/=np.linalg.norm(side,axis=1,keepdims=True)
up=np.cross(tangent,side)
twist=1.5*a+.45
cross=side*np.cos(twist[:,None])+up*np.sin(twist[:,None])
normal=-side*np.sin(twist[:,None])+up*np.cos(twist[:,None])
strips=np.linspace(-.31,.31,29)
mesh=along[:,None,:]+cross[:,None,:]*strips[None,:,None]+normal[:,None,:]*(.06*np.cos(5*strips))[None,:,None]
theta=.56
rot=np.array([[1,0,0],[0,np.cos(theta),-np.sin(theta)],[0,np.sin(theta),np.cos(theta)]])
mesh=mesh@rot.T
ax=.26
mesh=mesh@np.array([[np.cos(ax),np.sin(ax),0],[-np.sin(ax),np.cos(ax),0],[0,0,1]])
n=np.cross(np.diff(mesh[:,:-1],axis=0),np.diff(mesh[:-1],axis=1))
n/=np.linalg.norm(n,axis=2,keepdims=True)
lambert=np.abs(n@np.array([-.33,-.57,.75]))
depth=mesh[:-1,:-1,2]
edge=(np.abs(strips[:-1])/.31)**6
shade=26+176*lambert**1.8+edge[None,:]*19+13*np.sin(strips[None,:-1]*80)**2
shade=np.clip(shade+depth*15,20,239)
magnify=201/(1-.12*mesh[:,:,2])
screen=mesh[:,:,:2]*magnify[:,:,None]+[w*.49,h*.51]
drawing=Image.new('L',(w,h),16)
paint=ImageDraw.Draw(drawing)
for cell in np.argsort(depth.flatten(),kind='stable'):
    i,j=divmod(int(cell),len(strips)-1)
    poly=[tuple(screen[k,l]) for k,l in ((i,j),(i+1,j),(i+1,j+1),(i,j+1))]
    paint.polygon(poly,fill=int(shade[i,j]))
drawing.save(out/'creation.webp',quality=92)


# Foreground skyline samples for a shared responsive moon and iris origin.
ridge = np.asarray(Image.open(out/'mountain.webp').convert('L'))
skyline = []
for column in np.linspace(0, ridge.shape[1]-1, 101):
    left, right = max(0,int(column)-5), min(ridge.shape[1],int(column)+6)
    occupied = np.flatnonzero(np.mean(ridge[:,left:right]<195, axis=1)>.30)
    skyline.append(round(float(occupied[0])/ridge.shape[0], 3) if len(occupied) else 1)
(root/'src/skyline.ts').write_text(f'export const skyline = {skyline!r} as const;\n')

# Tonal masters for the Skills sculptures. The WebGL renderer supplies the dots.
def skill_canvas():
    im = Image.new('L', (1080,800), 16)
    return im, ImageDraw.Draw(im)

def iso(x,y,z):
    return (540+153*x-113*y, 400+54*x+68*y-105*z)

def block(draw, x, y, z, w, d, h, level):
    for corners, light in [
        (((0,d,0),(w,d,0),(w,d,h),(0,d,h)),.43),
        (((w,0,0),(w,d,0),(w,d,h),(w,0,h)),.65),
        (((0,0,h),(w,0,h),(w,d,h),(0,d,h)),1),
    ]:
        draw.polygon([iso(x+i,y+j,z+k) for i,j,k in corners],fill=int(level*light))

image, draw = skill_canvas()
for j in range(3):
    for i in range(7):
        block(draw,-2+i*.53,-.95+j*.59,-1.1,.46,.51,.32+i*.34,(184,215,237)[j])
image.save(out/'sorting-study.webp',quality=93)

image, draw = skill_canvas()
for layer in range(4):
    z=-1.88+layer*.95
    block(draw,-1.17,-1.1,z,2.34,2.2,.27,220-layer*4)
    for side in (-1,1):
        for row in range(6):
            y = -.90+row*.33
            draw.line([iso(side*.26,y,z+.28),iso(side*.77,y,z+.28),
                       iso(side*.87,y+.10,z+.28)],fill=79,width=8)
    draw.polygon([iso(x,y,z+.28) for x,y in [(-.24,-.33),(.24,-.33),(.24,.33),(-.24,.33)]],fill=66)
image.save(out/'memory-study.webp',quality=93)

image, draw = skill_canvas()
def pane(draw, x, y, z, width, height):
    def pos(u,v):
        return (540+x+u*width+v*31, 400+y+v*height+u*z)
    corners=[pos(u,v) for u,v in [(0,0),(1,0),(1,1),(0,1)]]
    draw.polygon(corners,fill=26)
    draw.line(corners+[corners[0]],fill=218,width=13,joint='curve')
    draw.line([pos(.08,.19),pos(.91,.19)],fill=140,width=8)
    for i in range(4):
        offset=.36+i*.124
        draw.line([pos(.14,offset),pos(.68-.1*(i%2),offset)],fill=190-i*24,width=12)
pane(draw,-338,-218,-106,520,342)
pane(draw,-12,-84,-64,284,325)
pane(draw,222,60,-28,106,253)
image.save(out/'interface-study.webp',quality=93)

image, draw = skill_canvas()
rng = np.random.default_rng(109)
for x,y,rx,ry,angle in [(322,325,122,82,-.44),(660,290,155,73,.42),(534,510,118,84,-.14)]:
    points = rng.normal(0,.47,(490,2))
    for u,v in points:
        if u*u+v*v>1.13: continue
        sx = x+u*rx*np.cos(angle)-v*ry*np.sin(angle)
        sy = y+u*rx*np.sin(angle)+v*ry*np.cos(angle)
        r = 2.5+(1.12-min(1.12,u*u+v*v))*4.8
        shade = int(226-105*min(1,u*u+v*v))
        draw.ellipse((sx-r,sy-r,sx+r,sy+r),fill=shade)
image.save(out/'clusters-study.webp',quality=93)

# A still uses the same tonal master as its live counterpart.
for name in ('sorting','memory','interface','clusters','portfolio'):
    if name == 'portfolio':
        width,height = 1080,608
        original = Image.open(out/'mountain.webp').convert('L')
        source = np.asarray(original.resize((width,height)))
        yy,xx=np.indices(source.shape)
        lens=np.hypot((xx/width-.5),(yy/height-.52)*.56)
        tone=np.clip((.955-source/255)*1.27,0,1)*np.clip((.48-lens)/.16,0,1)
        tone=np.maximum(tone,.44*np.clip((.005-np.abs(lens-.40))/.004,0,1))
    else:
        source=np.asarray(Image.open(out/(name+'-study.webp')).convert('L'))
        height,width=source.shape
        tone=np.clip((source-16.0)/209,0,1)**.78
    still=Image.new('L',(width,height),16)
    pen=ImageDraw.Draw(still)
    for y in range(5,height,10):
        for x in range(5,width,10):
            shade=tone[y,x]
            if shade<.045: continue
            r=4.3*np.sqrt(shade)
            pen.ellipse((x-r,y-r,x+r,y+r),fill=int(16+232*min(1,shade/.22)))
    still.save(out/(name+'.webp'),quality=92)

# A single strip of sampled geometry folds two orbits into the trefoil.
# Keep the two end poses in the original full-size masters.
tile_w,tile_h=540,400
fold=Image.new('L',(tile_w*7,tile_h),16)
theta=a*2
radii=(407+strips[None,:]*220)+32*np.sin(a[:,None]-.4)
u,v=radii*np.cos(theta[:,None]),radii*np.sin(theta[:,None])*.32
ring_pose=np.stack((u*.927+v*.375+1080*.51,-u*.375+v*.927+800*.49),axis=-1)*.5
ribbon_pose=screen*.5
for index, phase in enumerate(np.linspace(.12,.88,7)):
    tile=Image.new('L',(tile_w,tile_h),16)
    brush=ImageDraw.Draw(tile)
    t=phase*phase*(3-2*phase)
    geometry=ring_pose*(1-t)+ribbon_pose*t
    geometry[:,:,1]+=np.sin(a*2+.7)[:,None]*22*np.sin(phase*np.pi)
    order=np.argsort(((np.sin(theta[:-1])[:,None]*.28)*(1-t)+depth*t).flatten(),kind='stable')
    ring_luma=(.55+.28*np.sin(strips[:-1]*165)**2)*(120+22*np.sin(theta[:-1,None]))
    value=ring_luma*(1-t)+shade*t
    for cell in order:
        i,j=divmod(int(cell),len(strips)-1)
        poly=[tuple(geometry[k,l]) for k,l in ((i,j),(i+1,j),(i+1,j+1),(i,j+1))]
        brush.polygon(poly,fill=int(value[i,j]))
    fold.paste(tile,(tile_w*index,0))
fold.save(out/'ring-fold.webp',quality=89)
