from playwright.sync_api import sync_playwright
SITES={'original':'https://www.dhl.com/fr-en/home.html','clone':'https://cdhl.pages.dev/'}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    for name,url in SITES.items():
        pg=b.new_page(viewport={'width':1440,'height':900})
        try:
            r=pg.goto(url,wait_until='load',timeout=90000); pg.wait_for_timeout(6000)
            for y in range(0,9000,600): pg.mouse.wheel(0,600); pg.wait_for_timeout(250)
            pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(2000)
            pg.screenshot(path=f'compare/{name}.jpg',full_page=True,type='jpeg',quality=60)
            print(name,r.status,pg.title(),pg.evaluate('document.body.scrollHeight'))
        except Exception as e: print(name,'failed',str(e)[:200])
