"""Build local display assets. Python, NumPy, Pillow, fontTools and Brotli are required."""
import argparse
import json
import gzip
from io import BytesIO
import math
from pathlib import Path
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/art'
W, H = 1280, 720
PAPER, INK = 247, 16
BAYER = np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])
RNG = np.random.default_rng(2405)
CLOUDS = {}

def typography(source):
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.boundsPen import BoundsPen
    from fontTools import subset
    font = instantiateVariableFont(TTFont(source), {'wght': 900, 'opsz': 12})
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    def outline(text, path, square=False):
        advance, low, high, parts = 0, 0, 0, []
        for char in text:
            glyph = glyphs[cmap[ord(char)]]
            pen, bound = SVGPathPen(glyphs), BoundsPen(glyphs)
            glyph.draw(pen)
            glyph.draw(bound)
            if bound.bounds:
                low, high = min(low, bound.bounds[1]), max(high, bound.bounds[3])
                parts.append(f'<path transform="translate({advance} 0) scale(1 -1)" d="{pen.getCommands()}"/>')
            advance += 300 if char == ' ' else glyph.width - 7
        pad = 36 if square else 14
        width, height = advance + 2*pad, high-low+2*pad
        if square:
            side = max(width, height)
            vx, vy, width, height = (advance-side)/2, (-high-low-side)/2, side, side
        else:
            vx, vy = -pad, -high-pad
        path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="{vx} {vy} {width} {height}"><g fill="#101010" stroke="#101010" stroke-width="18" stroke-linejoin="round">{"".join(parts)}</g></svg>\n')
        return (width, height)
    nw, nh = outline('RISHIK RAJ P', OUT/'name.svg')
    outline('R', OUT/'r.svg', True)
    font_file=BytesIO()
    font.save(font_file)
    font_file.seek(0)
    face=ImageFont.truetype(font_file,620)
    r=Image.new('L',(800,800))
    d=ImageDraw.Draw(r)
    l,t,rr,b=face.getbbox('R',stroke_width=5)
    d.text(((800-rr+l)/2-l,(800-b+t)/2-t),'R',font=face,fill=255,stroke_width=5)
    cloud('r',np.asarray(r,dtype=float)/255)
    (ROOT/'src/wordmark.ts').write_text(f'export const nameAspect = {nw/nh};\n')
    heading = instantiateVariableFont(TTFont(source), {'wght': 900, 'opsz': 12})
    options = subset.Options()
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes=range(32, 255), text='’–—')
    sub.subset(heading)
    heading.flavor = 'woff2'
    heading.save(OUT/'bodoni.woff2')

def paper_image(density, dark, pixel=2):
    """Apply a 4×4 threshold matrix to square cells at print resolution."""
    h, w = density.shape
    small = np.asarray(Image.fromarray(np.uint8(np.clip(density, 0, 1)*255)).resize((w//pixel,h//pixel), Image.Resampling.BOX))/255
    yy,xx = np.indices(small.shape)
    threshold = (BAYER[yy%4,xx%4] + .5)/16
    on = small > threshold
    strength = np.where(on, np.clip(.45 + small * .9,0,1), 0)
    bg, fg = (INK, 242) if dark else (PAPER, INK)
    return Image.fromarray(np.uint8(bg+(fg-bg)*strength)).resize((w,h), Image.Resampling.NEAREST)

def cloud(name, density, depth=None):
    """Resample weighted pixels and match equal-mass spatial partitions."""
    h,w = density.shape
    # Each asset uses the same count, so equal spatial ranks correspond between studies.
    flat = np.maximum(density.flatten()-.015,0)
    weights = flat / flat.sum()
    idx = RNG.choice(flat.size, 65536, p=weights)
    ix, iy = idx%w, idx//w
    x, y = (ix+RNG.random(idx.size))/w, (iy+RNG.random(idx.size))/h
    depth = (y if depth is None else depth[iy,ix])
    # A local tone channel carries low-density mist and lit relief slopes.
    tone = np.clip(.36 + density[iy,ix]*.85, 0, 1)
    CLOUDS[name]=np.stack([x,y,depth,tone],axis=1)

def partitions(points):
    # At each rung the source and target split the same share of points across
    # alternating axes. Matching within these bands keeps neighboring slopes,
    # shelves and dot patterns together as their shapes change.
    order=np.arange(len(points))
    for level in range(12):
        axis=level%2
        stride=len(points)>>level
        for i in range(0,len(points),stride):
            section=order[i:i+stride]
            sorted_indices=np.lexsort((points[section,1-axis],points[section,axis]))
            order[i:i+stride]=section[sorted_indices]
    return points[order]

def refine(source,target):
    # Reduce crossed paths between nearby points, including pairs on either
    # side of a partition boundary. This relaxes hard bands in the midpoints.
    angles=np.linspace(0,np.pi,16,endpoint=False)
    for angle in angles:
        horizontal=np.array([np.cos(angle),np.sin(angle)])
        vertical=np.array([-horizontal[1],horizontal[0]])
        mid=(source[:,:2]+target[:,:2])*.5
        along=np.sum(mid*horizontal,axis=1)
        across=np.sum(mid*vertical,axis=1)
        rank=np.lexsort((along,np.floor(across*36+2*angle)))
        for stride in (1,3,9,23):
            a=rank[:-stride].reshape(-1)[:((len(rank)-stride)//(2*stride))*(2*stride)]
            groups=a.reshape(-1,2*stride)
            left=groups[:,:stride].ravel()
            right=groups[:,stride:].ravel()
            improves=np.sum((source[left,:2]-source[right,:2])*(target[left,:2]-target[right,:2]),axis=1)<0
            a,b=left[improves],right[improves]
            target[a],target[b]=target[b].copy(),target[a].copy()
    return target

def write_clouds():
    previous=None
    for name in ['mountain','kerala','auranr','melofi','unix-shell','portfolio','sorting','memory','interface','clusters','r']:
        if name not in CLOUDS:
            continue
        ordered=partitions(CLOUDS[name])
        if previous is not None:
            ordered=refine(previous,ordered)
        previous=ordered
        write_cloud(name,np.clip(ordered,0,1))

def write_cloud(name, ordered):
    xy=np.uint16(np.round(ordered[:,:2]*4095))
    encoded=np.empty((len(ordered),5),np.uint8)
    encoded[:,0]=xy[:,0]>>4
    encoded[:,1]=xy[:,1]>>4
    encoded[:,2]=(xy[:,0]&15)<<4 | (xy[:,1]&15)
    encoded[:,3:]=np.uint8(np.round(ordered[:,2:]*255))
    (OUT/(name+'.bin.gz')).write_bytes(gzip.compress(encoded.tobytes(),compresslevel=9,mtime=0))

def mountain(source):
    img = Image.open(source).convert('L').resize((W,H),Image.Resampling.LANCZOS)
    src = np.asarray(img,dtype=float)
    darkness = np.clip((251-src)/246,0,1)
    darkness[darkness < .022] = 0
    y,x = np.indices(src.shape,dtype=float)
    # The source is an illustration; this depth proxy is used for its perspective lift.
    tone = np.asarray(Image.fromarray(np.uint8(darkness*255)).filter(ImageFilter.GaussianBlur(10)))/255
    depth = np.clip(y/H*.72+tone*.25+x/W*.02,0,1)
    Image.fromarray(np.uint8(PAPER-darkness*(PAPER-INK))).save(OUT/'mountain.webp',quality=84)
    cloud('mountain', darkness, depth)

@lru_cache
def dem_tile(directory, tx, ty):
    return np.asarray(Image.open(directory/f'dem-{tx}-{ty}.png').convert('RGB'),dtype=np.float64)

def kerala(boundary, tiles):
    f = next(f for f in json.loads(boundary.read_text())['features'] if f['properties']['shapeName'].lower() == 'kerala')
    polys = f['geometry']['coordinates']
    if f['geometry']['type']=='Polygon':
        polys = [polys]
    w,h = 800,900
    k, ca, origin_x, origin_y = 187, math.cos(math.radians(10.5)), 267, 42
    def project(lon,lat):
        return (origin_x+(lon-74.82)*k*ca, origin_y+(12.81-lat)*k)
    mask = Image.new('L',(w,h))
    draw = ImageDraw.Draw(mask)
    for outer,*holes in polys:
        draw.polygon([project(*p) for p in outer],fill=255)
        for hole in holes:
            draw.polygon([project(*p) for p in hole],fill=0)
    y,x = np.indices((h,w))
    lon,lat = (x-origin_x)/k/ca+74.82,12.81-(y-origin_y)/k
    tx = (lon+180)/360*65536
    ty = (1-np.arcsinh(np.tan(np.deg2rad(lat)))/np.pi)/2*65536
    tile_x,tile_y = np.int32(tx//256),np.int32(ty//256)
    elevation = np.zeros_like(tx)
    for path in tiles.glob('dem-*-*.png'):
        _,a,b=path.stem.split('-')
        a,b=int(a),int(b)
        select=(tile_x==a)&(tile_y==b)
        rgb=dem_tile(tiles,a,b)[np.int32(ty[select])%256,np.int32(tx[select])%256]
        elevation[select]=rgb[:,0]*256+rgb[:,1]+rgb[:,2]/256-32768
    elevation=np.maximum(elevation,0)
    # Structural relief follows real elevation; a northwest light reveals smaller slopes.
    e=np.asarray(Image.fromarray(elevation.astype(np.float32)).resize((w//2,h//2),Image.Resampling.BILINEAR).resize((w,h),Image.Resampling.BILINEAR))
    ey,ex=np.gradient(e)
    shade=np.clip(.17+.42*np.clip(e/1700,0,1)+.32*(ex+ey*.65)/(24+np.hypot(ex,ey)),.05,.9)
    inside=np.asarray(mask)>0
    rim=inside & (np.asarray(mask.filter(ImageFilter.MinFilter(5)))==0)
    shade=np.where(inside,shade,0)
    shade[rim]=np.maximum(shade[rim],.62)
    paper_image(shade,False).save(OUT/'kerala.webp',quality=88)
    cloud('kerala',shade,np.clip(elevation/2600,0,1))
    # Keep only the regional boundary and reproducible relief coordinates.
    for name,note,lon,lat,shape in [('Calicut','Home',75.78389,11.24889,'square'),('Amritapuri','Campus',76.489693,9.095476,'diamond')]:
        px,py=project(lon,lat)
        yield {'label':name,'note':note,'x':round(px/w*100,3),'y':round(py/h*100,3),'shape':shape}

def sheet():
    im=Image.new('L',(W,H))
    return im, ImageDraw.Draw(im)

def plot(draw,x,y,shade,size=1.5):
    v=int(np.clip(shade,0,255))
    draw.rectangle((x-size/2,y-size/2,x+size/2,y+size/2),fill=v)

def landscape(draw, exploded=False):
    xs=np.linspace(-40,1320,510)
    for j in range(110):
        z=j/109
        ys=390+z*300 - (26+32*z)*np.sin(xs*.007+z*7) - (18+28*z)*np.sin(xs*.012-z*15)
        ys-=np.maximum(xs-835,0)*(.19+.07*np.cos(z*8))
        ys+=np.sin(xs*.026+z*38)*(3+8*z)
        if exploded:
            xs2=xs*.81+230+z*105
            ys=ys*.76+118-((int(z*9)%3)==0)*35
        else:
            xs2=xs
        for i,(x,y) in enumerate(zip(xs2,ys)):
            light=abs(np.sin(x*.007+z*17)+.6*np.cos(x*.017-z*20))**1.8
            shade=(55+100*light)*np.clip((y-390)/150,.12,1)*(1-.65*z)
            # Leave a quiet field behind the editorial copy without a hard crop.
            visibility=max(0,min(1,max((x-245)/240,(y-464)/105)))
            if visibility>0:
                plot(draw,x,y,shade*visibility,1+z*.85)

def aura(rings=True):
    im,d=sheet()
    for i in range(7 if rings else 0):
        radius=145+i*51
        for t in np.linspace(0,math.tau,360):
            x=684+radius*math.cos(t)
            y=400+radius*.40*math.sin(t)-radius*.16*math.cos(t)
            light=max(0.15,.55+.45*math.sin(t-.7))
            plot(d,x,y,(142-i*12)*light,2 if i<3 else 1.4)
    device=Image.new('LA',(260,480))
    p=ImageDraw.Draw(device)
    p.rounded_rectangle((20,13,254,467),radius=38,fill=(52,255),outline=(127,255),width=2)
    for offset in range(8):
        p.rounded_rectangle((6+offset,6+offset,242-offset,460-offset),radius=34,
                            fill=(221-offset*20,255))
    p.rounded_rectangle((16,16,233,451),radius=28,fill=(18,255),outline=(124,255),width=2)
    for y in range(24,443):
        shine=22+int(20*math.exp(-((y-155)/155)**2))
        p.line((43,y,209,y),fill=(shine,255),width=1)
    p.rounded_rectangle((97,27,151,40),radius=7,fill=(5,255),outline=(86,255),width=1)
    p.ellipse((128,30,133,35),fill=(125,255))
    p.text((40,93),'NETWORK',fill=(193,255))
    for index in range(4):
        y=261+index*30
        p.line((39,y,207,y),fill=(71,255))
        p.line((40,y-7,110+index*15,y-7),fill=(119+index*12,255),width=2)
    curve=[(39+i,202-math.sin(i*.075)*12-math.sin(i*.24)*5-i*.18) for i in range(170)]
    p.line(curve,fill=(221,255),width=3)
    p.rounded_rectangle((91,432,158,436),radius=2,fill=(145,255))
    p.line((243,131,243,190),fill=(214,255),width=3)
    device=device.rotate(-18,Image.Resampling.BICUBIC,expand=True)
    offset=(650-device.width//2,360-device.height//2)
    im.paste(device.getchannel('L'),offset,device.getchannel('A'))
    if rings:
        return im
    mask=Image.new('L',(W,H))
    mask.paste(device.getchannel('A'),offset)
    gray=im.filter(ImageFilter.MaxFilter(3)).point(lambda v: int(INK+(PAPER-INK)*v/255))
    rgba=gray.convert('RGBA')
    rgba.putalpha(mask)
    return rgba

def sound_bands(d, foreground=False):
    for j in range(24):
        z=j/23
        for x in range(0,W,5):
            y=475+42*z+68*np.sin(x*.008+z*2.2)+33*np.cos(x*.014+z*3)
            y-=np.clip((x-360)*.20,0,135)
            if foreground:
                y+=125-25*np.sin(x*.018)
            if not foreground or x>335:
                plot(d,x,y,(115+95*np.sin(z*math.pi))*(.45+.55*(x/W)),1.8)

def headphones():
    im,d=sheet()
    # Oversized record, intentionally cropped at the print's left edge.
    cx,cy=253,351
    for radius in range(36,370,7):
        box=(cx-radius,cy-radius,cx+radius,cy+radius)
        d.arc(box,185,342,fill=28+(radius%19)*2,width=2)
        d.arc(box,13,150,fill=44+(radius%13)*4,width=2)
    for radius,tone,size in [(367,174,3),(360,100,2),(107,144,2),(97,86,2),(22,164,3),(7,195,3)]:
        d.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),outline=tone,width=size)
    d.line((cx+29,cy-63,cx+60,cy-44),fill=130,width=3)
    sound_bands(d)
    # Curved headband sampled across its cylindrical cross-section.
    for t in np.linspace(math.pi*.013,math.pi*.99,370):
        for j in range(24):
            u=j/23
            r=1+u*.15
            x=860+math.cos(t)*169*r+math.sin(t)*71
            y=345-math.sin(t)*228*r+math.cos(t)*29
            shade=30+196*np.sin((u*.93+.07)*math.pi)**1.3
            plot(d,x,y,shade*(.67+.33*np.cos(t)),2.4)
    for x,y,flip in [(698,366,-1),(1019,360,1)]:
        poly=[(x-11,y-38),(x+19,y-55),(x+42,y+4),(x+16,y+25)]
        if flip>0:
            poly=[(2*x-a,b+28) for a,b in poly]
        d.polygon(poly,fill=102,outline=223,width=3)
        d.line((x+6*flip,y,x-16*flip,y+90),fill=197,width=10)
    # Layered ear cups use oriented ellipses with an inset face and directional highlights.
    def cup(cx,cy,rx,ry,tilt):
        ca,sa=math.cos(tilt),math.sin(tilt)
        def project(t, r, offset):
            a,b=math.cos(t)*rx*r,math.sin(t)*ry*r
            return (cx+a*ca-b*sa+offset,cy+a*sa+b*ca-offset*.16)
        ts=np.linspace(0,math.tau,236)
        d.polygon([project(t,1.19,0) for t in ts],fill=19)
        for layer in np.linspace(1.16,1.44,18):
            for t in ts:
                shade=(.19+.81*max(0,math.cos(t+2.24)))*228
                plot(d,*project(t,layer,(1.40-layer)*90),shade,2.9)
        d.polygon([project(t,1.12,20) for t in ts],fill=17)
        for r in np.linspace(.12,1.12,36):
            for t in np.linspace(0,math.tau,max(16,int(140*r))):
                shade=(.4+.6*max(0,math.cos(t+2)))*((234 if r>.99 else 118)*r**1.4)
                plot(d,*project(t,r,20),shade,2.2)
        for t in ts:
            plot(d,*project(t,1.1,20),161+65*math.cos(t+2.2),2)
    cup(720,464,61,93,-.36)
    cup(943,454,82,103,.44)
    sound_bands(d,True)
    return im

def terminal(editorial=False):
    im,d=sheet()
    front=[(645,200),(1061,96),(1038,467),(585,535)]
    side=[front[1],(1235,228),(1225,508),front[2]]
    d.polygon(side,fill=69,outline=171,width=3)
    for y in range(299,449,15):
        d.line((1077,y,1212,y+52),fill=12,width=8)
        d.line((1077,y+8,1212,y+60),fill=140,width=2)
    d.polygon(front,fill=155,outline=239,width=4)
    d.polygon([(657,224),(1030,130),(1011,436),(617,492)],fill=45,outline=80,width=4)
    screen=[(680,250),(1004,167),(986,411),(640,456)]
    d.polygon(screen,fill=21,outline=107,width=5)
    for j in range(55):
        t=j/55
        x0=682-38*t; x1=999-16*t; y0=252+198*t; y1=173+237*t
        d.line((x0,y0,x1,y1),fill=int(22+19*math.sin(t*math.pi)),width=2)
    mono=ImageFont.truetype('/usr/share/fonts/liberation/LiberationMono-Bold.ttf',37)
    if editorial:
        d.polygon(screen,fill=22,outline=113,width=4)
        prompt=ImageFont.truetype('/usr/share/fonts/liberation/LiberationMono-Bold.ttf',51)
        d.text((680,287),'> ls',font=prompt,fill=249)
        d.rectangle((819,295,840,339),fill=222)
    else:
        d.text((690,291),'shell>> ls',font=mono,fill=249)
        d.rectangle((928,298,946,330),fill=210)
    for i in range(3):
        x=889+35*i
        d.polygon([(x,449-i*5),(x+25,446-i*5),(x+25,461-i*5),(x,464-i*5)],fill=37,outline=218,width=2)
    d.polygon([(580,563),(1034,490),(1215,543),(1199,668),(515,682)],fill=96,outline=200,width=4)
    d.polygon([(580,563),(1034,490),(1027,620),(515,682)],fill=143,outline=198,width=3)
    d.polygon([(866,535),(997,517),(995,527),(861,545)],fill=15)
    d.polygon([(543,593),(889,597),(846,694),(339,694)],fill=59,outline=189,width=3)
    for row in range(5):
        for col in range(12):
            x=532+col*(27+row*1.05)-row*35
            y=598+row*18+col*.2
            d.polygon([(x,y),(x+24+row,y),(x+19+row,y+12),(x-8,y+13)],fill=171-row*7,outline=228,width=1)
    if editorial:
        centered,_=sheet()
        centered.paste(im,(-135,-13))
        return centered
    return im

def portfolio():
    im,d=sheet()
    x,y,w,h=94,153,1092,411
    d.rounded_rectangle((x+18,y+16,x+w+18,y+h+16),radius=12,fill=25,outline=92,width=2)
    d.rounded_rectangle((x,y,x+w,y+h),radius=12,fill=33,outline=217,width=3)
    d.line((x+2,y+43,x+w-2,y+43),fill=114,width=2)
    for i in range(3):
        d.ellipse((x+16+i*16,y+16,x+23+i*16,y+23),outline=173,width=1)
    mountain=Image.open(OUT/'mountain.webp').convert('L').resize((w-10,h-53),Image.Resampling.LANCZOS)
    ridge=np.asarray(mountain,dtype=float)
    tone=np.uint8(27+193*np.clip((247-ridge)/204,0,1))
    im.paste(Image.fromarray(tone),(x+5,y+48))
    for px,py,r in np.fromfile(OUT/'geist-name.dots',dtype='<f4').reshape(-1,3):
        cx,cy=x+72+px*471,y+122+py*56
        radius=max(1,r*530)
        d.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),fill=222)
    d.ellipse((x+752,y+100,x+812,y+160),fill=129)
    return im

def study(id):
    w,h=800,720
    im=Image.new('L',(w,h))
    d=ImageDraw.Draw(im)
    if id=='clusters':
        for cx,cy,sx,sy,n in [(280,430,67,78,1270),(510,250,58,61,890),(255,165,34,32,280),(551,556,35,49,315)]:
            for x,y in zip(RNG.normal(cx,sx,n),RNG.normal(cy,sy,n)):
                r=((x-cx)/sx)**2+((y-cy)/sy)**2
                plot(d,x,y,105+118*np.exp(-r/4),2+(r<1))
        for x,y in RNG.uniform((71,69),(721,657),(240,2)):
            plot(d,x,y,80,1.7)
    elif id=='sorting':
        for i in range(26):
            for j in range(3+i):
                plot(d,101+i*23,560-j*12,140+(j%5)*21,4)
        for i in range(12):
            d.line((104,560-i*34,682,560-i*34),fill=24)
    elif id=='memory':
        for i in range(7):
            for j in range(8):
                x,y=92+j*61+i*17,250+i*32-j*13
                v=48+(i+j)%4*42
                d.polygon([(x,y),(x+48,y-9),(x+70,y),(x+19,y+12)],fill=v,outline=198)
                d.polygon([(x+19,y+12),(x+70,y),(x+70,y+22),(x+19,y+33)],fill=v//2,outline=121)
                d.polygon([(x,y),(x+19,y+12),(x+19,y+33),(x,y+21)],fill=v//3,outline=95)
    else:
        d.rectangle((144,158,655,551),outline=181,width=3)
        d.rectangle((166,180,632,231),fill=75)
        d.rectangle((166,256,356,522),fill=123)
        d.rectangle((382,256,632,389),outline=179,width=3)
        for i in range(5):
            d.rectangle((382,419+i*22,610-i*25,422+i*22),fill=199)
    return im

def vinyl():
    im,d=sheet()
    cx,cy=640,360
    for radius in range(99,320,9):
        for t in np.linspace(0,math.tau,round(radius*1.4),endpoint=False):
            reflection=max(0,math.cos(t-1.1))**10+max(0,math.cos(t-4.2))**14*.56
            shade=74+117*reflection+18*math.cos(radius*.11)
            plot(d,cx+radius*math.cos(t),cy+radius*math.sin(t),shade,2.3+reflection)
    for radius,tone in [(325,170),(319,103),(92,185),(81,112),(17,210),(8,242)]:
        d.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),outline=tone,width=3)
    for i in range(5):
        d.line((cx-38,cy+32+i*6,cx+38-i*4,cy+32+i*6),fill=55-i*5,width=2)
    d.arc((cx-57,cy-57,cx+57,cy+57),200,325,fill=137,width=2)
    return im


def open_terrain():
    im,d=sheet()
    ridge=np.asarray(Image.open(OUT/'mountain.webp').convert('L'),dtype=float)
    y,x=np.indices(ridge.shape)
    edge=np.clip(x/180,0,1)*np.clip((W-x)/205,0,1)*np.clip((H-y)/117,0,1)
    density=np.clip((245-ridge)/181,0,1)
    im.paste(Image.fromarray(np.uint8(density*edge*241)))
    for px,py,r in np.fromfile(OUT/'intro-name.dots',dtype='<f4').reshape(-1,3):
        cx,cy=120+px*812,145+py*98
        radius=max(1.25,r*1040)
        d.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),fill=230)
    return im


def project_tones(only=None):
    """Build grayscale artwork for the renderer to halftone once at display size."""
    if only is None or 'auranr' in only:
        aura(rings=False).save(OUT / 'auranr-device.webp', quality=90, exact=True)
    for name, make in [('auranr', aura), ('melofi', headphones), ('unix-shell', terminal), ('portfolio', portfolio),
                       ('melofi-index', vinyl), ('unix-shell-index', lambda: terminal(editorial=True)),
                       ('portfolio-index', open_terrain)]:
        if only is not None and name not in only:
            continue
        illustrated = make().filter(ImageFilter.MaxFilter(3))
        density = np.asarray(illustrated, dtype=float) / 255
        gray = np.uint8(INK + (PAPER - INK) * density)
        Image.fromarray(gray).save(OUT / (name + '-tone.webp'), quality=90)
        # A circular-dot print is used on mobile and when the WebGL stage is unavailable.
        small=np.asarray(illustrated.resize((W//4,H//4),Image.Resampling.BOX),dtype=float)/255
        still=Image.new('L',(W,H),INK)
        draw=ImageDraw.Draw(still)
        for row,col in zip(*np.where(small>.030)):
            value=small[row,col]
            radius=1.75*value**.40
            x,y=col*4+2,row*4+2
            draw.ellipse((x-radius,y-radius,x+radius,y+radius),fill=int(INK+(PAPER-INK)*min(1,value*2.7)))
        still.save(OUT / (name + '.webp'), quality=87)


def print_art(name, im, still=True):
    density=np.asarray(im,dtype=float)/255
    if still:
        paper_image(density,True,2).save(OUT/(name+'.webp'),quality=86)
    cloud(name,density)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources',type=Path,help='Directory containing bodoni.ttf, india.geojson and DEM tiles')
    parser.add_argument('--mountain',type=Path,default=ROOT/'Portfolio-Codex/references/05-Mountain-source.png')
    parser.add_argument('--opening-only',action='store_true')
    parser.add_argument('--project-tones',action='store_true',help='Regenerate only grayscale project art')
    args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    if args.project_tones:
        project_tones()
        raise SystemExit(0)
    if args.sources is None:
        parser.error('--sources is required for the full artwork build')
    typography(args.sources/'bodoni.ttf')
    mountain(args.mountain)
    data=list(kerala(args.sources/'india.geojson',args.sources))
    (ROOT/'src/markers.mjs').write_text('export const markers = '+json.dumps(data,indent=2)+';\n')
    if not args.opening_only:
        project_tones()
        for name,make in [('auranr',aura),('melofi',headphones),('unix-shell',terminal),('portfolio',portfolio)]:
            print_art(name,make(),still=False)
        for name in ['sorting','memory','interface','clusters']:
            print_art(name,study(name))

    write_clouds()
