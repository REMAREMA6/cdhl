import pathlib,re,posixpath
root=pathlib.Path('site')
have={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
def real(path):
    q=path[:-5] if re.search(r'\.[A-Za-z0-9]+\.html$',path) else path
    q=q[7:] if q.startswith('assets/') else q
    d,f=posixpath.split(q); stem,dot,ext=f.rpartition('.')
    d2=d.replace('.','_')
    for c in (f'assets/{d}/{f}',f'assets/{d2}/{f}',f'assets/{d2}/{stem.replace(".","_")}.{ext}',f'assets/{d}/{stem.replace(".","_")}.{ext}'):
        if c in have: return c
ATTR=re.compile(r'''\b(src|href|data-src)=(["'])([^"'#?]+?\.(?:js|css|woff2?|svg|png|jpe?g|webp|gif)(?:\.html)?)(\?[^"']*)?\2''',re.I)
pages=refs=0
for p in root.rglob('*.html'):
    s=p.read_text(errors='surrogateescape')
    if '<html' not in s[:2000].lower() and '<!doctype' not in s[:200].lower(): continue
    base=p.relative_to(root).parent.as_posix()
    def sub(m):
        global refs
        u=m[3]
        if re.match(r'([a-z]+:|//)',u,re.I): return m[0]
        full=posixpath.normpath(u.lstrip('/') if u.startswith('/') else posixpath.join(base,u))
        if full in have and not full.endswith('.html'): return m[0]
        c=real(full)
        if not c: return m[0]
        refs+=1
        return f'{m[1]}={m[2]}/{c}{m[2]}'
    t=ATTR.sub(sub,s)
    if t!=s: p.write_text(t,errors='surrogateescape'); pages+=1
print('pages',pages,'links fixed',refs)
