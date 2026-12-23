"""Derive every brand asset from the master logo (assets/logo-master.png)."""
from PIL import Image, ImageChops
m=Image.open('src/assets/logo-master.png').convert('RGB')
bg=m.getpixel((5,5))
diff=ImageChops.difference(m,Image.new('RGB',m.size,bg)).convert('L')
# the cream bookmark is close to the background, so it uses a low threshold
alpha=diff.point(lambda v:0 if v<5 else min(255,(v-5)*16))
cut=m.convert('RGBA'); cut.putalpha(alpha)
full=cut.crop(alpha.getbbox()); full.save('public/logo/logo.png')
em=cut.crop((0,0,m.width,672)); em=em.crop(em.getchannel('A').getbbox()); em.save('public/logo/emblem.png')
def light(img):
    o=Image.new('RGBA',img.size,(244,240,232,255)); o.putalpha(img.getchannel('A')); return o
light(full).save('public/logo/logo-on-dark.png'); light(em).save('public/logo/emblem-on-dark.png')
def icon(size,path,scale):
    c=Image.new('RGBA',(size,size),(244,240,232,255))
    e=em.copy(); e.thumbnail((int(size*scale),)*2,Image.LANCZOS)
    c.alpha_composite(e,((size-e.width)//2,(size-e.height)//2)); c.save(path)
for s in (16,32,48): icon(s,f'public/favicon/favicon-{s}.png',.96)
Image.open('public/favicon/favicon-48.png').save('public/favicon/favicon.ico',sizes=[(16,16),(32,32),(48,48)])
icon(180,'public/icons/apple-touch-icon.png',.82)
for s in (192,512): icon(s,f'public/icons/icon-{s}.png',.82); icon(s,f'public/icons/maskable-{s}.png',.64)
