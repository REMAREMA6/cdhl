import pathlib,shutil,re
root=pathlib.Path('site')
shutil.copy('sim/track.html',root/'track.html'); shutil.copy('sim/sim.js',root/'sim.js')
n=0
for p in root.rglob('*.html'):
    s=p.read_text(errors='surrogateescape')
    t=re.sub(r'<script[^>]*adobedtm[^>]*>\s*</script>','',s)
    if p.name!='track.html' and '</body>' in t and '/sim.js' not in t:
        t=t.replace('</body>','<script src="/sim.js"></script></body>',1); n+=1
    if t!=s: p.write_text(t,errors='surrogateescape')
print('pages wired',n)
