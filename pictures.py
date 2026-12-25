import pathlib,urllib.request,urllib.parse,concurrent.futures as cf
OLD='https://43989f0b.cdhl.pages.dev/'
root=pathlib.Path('site')
files=[p for p in root.rglob('*') if p.suffix.lower() in ('.png','.jpg','.jpeg','.webp','.gif') and 'logo' not in p.name.lower() and 'favicon' not in p.name.lower()]
def get(p):
    u=OLD+urllib.parse.quote(p.relative_to(root).as_posix())
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=30)
        if not r.headers.get('Content-Type','').startswith('image/'): return 0
        p.write_bytes(r.read()); return 1
    except Exception: return 0
with cf.ThreadPoolExecutor(16) as ex: n=sum(ex.map(get,files))
print('restored',n,'of',len(files))
