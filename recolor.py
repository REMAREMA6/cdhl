import pathlib,re
from PIL import Image,ImageDraw
BACK={'#dbe7ff':'#ffcc00','219,231,255':'255,204,0','#0b3d91':'#d40511','11,61,145':'212,5,17'}
TEXT={'.html','.css','.js','.json','.svg','.xml','.txt','.webmanifest'}
for root in ('site','sim'):
    for p in pathlib.Path(root).rglob('*'):
        if not p.is_file(): continue
        ext=p.suffix.lower()
        if ext in TEXT:
            s=p.read_text(errors='surrogateescape'); t=s
            for a,b in BACK.items(): t=re.sub(re.escape(a),b,t,flags=re.I)
            t=t.replace('#c9d6ea','#e9e9e9').replace('#8fa8cf','#d0d0d0')
            if t!=s: p.write_text(t,errors='surrogateescape')
        elif ext in ('.png','.jpg','.jpeg','.webp','.gif'):
            try:
                src=Image.open(p); fmt=src.format; im=src.convert('RGB')
            except Exception: continue
            w,h=im.size
            if all(abs(a-b)<6 for a,b in zip(im.getpixel((0,0)),(201,214,234))):
                im=Image.new('RGB',(w,h),(233,233,233))
                ImageDraw.Draw(im).polygon([(0,h),(0,h*3//4),(w//3,h*2//5),(w//2,h*2//3),(w*2//3,h*3//10),(w,h*3//4),(w,h)],fill=(208,208,208))
                im.save(p,fmt)
