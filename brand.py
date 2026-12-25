# swap the logos printed inside photos: paint out, then letter CDHL at the same place and angle
import pathlib,cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans-BoldOblique.ttf'
# name: [(polygon, (centre, text height, angle) or None)]
SPOTS={
 'europe-core-homepage-banner_web_1920':[([(1306,215),(1372,190),(1384,208),(1318,236)],((1345,212),17,20))],
 'male-dhl-employee':[([(882,376),(934,376),(940,430),(884,432)],((911,404),20,-3)),([(383,643),(417,643),(417,664),(383,664)],None),([(319,636),(338,636),(338,668),(319,668)],None)],
 'woman-signs-for-package-0002':[([(915,790),(950,772),(1050,875),(1015,895)],((982,833),36,-45)),([(968,946),(1032,946),(1032,960),(968,960)],None)],
 'employees-working-in-warehouse-0005':[([(408,524),(442,524),(442,550),(408,550)],None)],
 'workers-at-the-container-port':[([(704,488),(722,488),(730,610),(712,612)],None),([(672,548),(690,548),(712,606),(696,612)],None),([(724,772),(768,766),(770,792),(728,800)],((747,783),12,15))],
}
for p in pathlib.Path('site').rglob('*'):
    if p.suffix.lower() not in ('.jpg','.jpeg','.png'): continue
    for name,spots in SPOTS.items():
        if name not in p.name: continue
        im=cv2.imread(str(p),cv2.IMREAD_UNCHANGED)
        if im is None or im.shape[1] not in (1918,1280): continue
        rgb=im[:,:,:3].copy();mask=np.zeros(rgb.shape[:2],np.uint8)
        for poly,_ in spots: cv2.fillPoly(mask,[np.array(poly)],255)
        rgb=cv2.inpaint(rgb,mask,5,cv2.INPAINT_TELEA)
        out=Image.fromarray(cv2.cvtColor(rgb,cv2.COLOR_BGR2RGB)).convert('RGBA')
        for _,text in spots:
            if not text: continue
            c,h,a=text;f=ImageFont.truetype(FONT,h)
            t=Image.new('RGBA',(h*5,h*2));ImageDraw.Draw(t).text((h*2.5,h),'CDHL',font=f,fill=(212,5,17,255),anchor='mm')
            t=t.rotate(a,expand=True,resample=Image.BICUBIC)
            out.alpha_composite(t,(c[0]-t.width//2,c[1]-t.height//2))
        out.convert('RGB').save(p,quality=90)
        print('rebranded',p.name)
