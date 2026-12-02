from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
q=Path('qa/screenshots')
for w in ('1920','1280'):
    thumb_w=410
    thumb_h=231
    panel=Image.new('RGB',(4*(thumb_w+12)+12,4*(thumb_h+27)+12),'#111a16')
    for n in range(1,17):
        src=q/f'{w}-{n:02d}.png'
        if not src.exists(): continue
        x=12+((n-1)%4)*(thumb_w+12); y=12+((n-1)//4)*(thumb_h+27)
        tile=Image.open(src).convert('RGB').resize((thumb_w,thumb_h),Image.Resampling.LANCZOS)
        panel.paste(tile,(x,y))
        ImageDraw.Draw(panel).text((x,y+thumb_h+4),f'{n:02d}  |  {w}px',fill='#eeeeee')
    panel.save(q/f'{w}-contact-sheet.jpg',quality=91)

