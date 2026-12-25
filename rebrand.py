import re,pathlib
from PIL import Image,ImageDraw
root=pathlib.Path('site')
TEXT={'.html','.css','.js','.json','.svg','.xml','.txt','.webmanifest'}
LOGO='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40"><rect width="160" height="40" rx="4" fill="#0b3d91"/><text x="80" y="28" text-anchor="middle" font-family="Arial" font-weight="700" font-style="italic" font-size="24" fill="#fff">CDHL</text></svg>'
COL={'#ffcc00':'#dbe7ff','#fc0':'#dbe7ff','#d40511':'#0b3d91','#ffcb05':'#dbe7ff','255,204,0':'219,231,255','212,5,17':'11,61,145'}
RASTER={'.png':'PNG','.jpg':'JPEG','.jpeg':'JPEG','.webp':'WEBP','.gif':'GIF','.ico':'ICO','.avif':'PNG'}
WORD=r'(?<![A-Za-z])DHL(?![a-z])'
files=[p for p in root.rglob('*') if p.is_file()]
for p in files:
    ext=p.suffix.lower()
    if ext=='.svg' and 'logo' in p.name.lower():
        p.write_text(LOGO); continue
    if ext in RASTER:
        try: w,h=Image.open(p).size
        except Exception: w,h=800,450
        im=Image.new('RGB',(w,h),(201,214,234))
        ImageDraw.Draw(im).polygon([(0,h),(0,h*3//4),(w//3,h*2//5),(w//2,h*2//3),(w*2//3,h*3//10),(w,h*3//4),(w,h)],fill=(143,168,207))
        im.save(p,RASTER[ext]); continue
    if ext in TEXT:
        s=p.read_text(errors='surrogateescape')
        s=re.sub(WORD,'CDHL',s)
        s=s.replace('Deutsche Post','CDHL')
        for a,b in COL.items(): s=re.sub(re.escape(a)+r'(?![0-9a-fA-F])',b,s,flags=re.I)
        s=re.sub(r'<svg(?=[^>]*(?:logo|CDHL))[^>]*>.*?</svg>',LOGO,s,flags=re.S|re.I)
        p.write_text(s,errors='surrogateescape')
left=sum(len(re.findall(WORD,p.read_text(errors='ignore'))) for p in files if p.suffix.lower() in TEXT)
print('files',len(files),'DHL mentions left',left)
