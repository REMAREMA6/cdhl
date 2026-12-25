import pathlib,re,shutil
root=pathlib.Path('site')
shutil.copy('new/sim.js',root/'sim.js'); (root/'track.html').unlink(missing_ok=True); shutil.rmtree('sim',ignore_errors=True)
for p in root.rglob('*.html'):
    s=p.read_text(errors='surrogateescape')
    t=re.sub(r'<script[^>]*src="[^"]*(?:bLFIq|dove\.dhl\.com|adobedtm)[^"]*"[^>]*>\s*</script>','',s)
    if t!=s: p.write_text(t,errors='surrogateescape')
