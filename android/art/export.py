# python3 android/art/export.py icon.png: writes the launcher icon and the opening picture into res/
import sys,os
from PIL import Image,ImageDraw
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../res');i=Image.open(sys.argv[1]).convert('RGB');n=i.width
os.makedirs(R+'/mipmap-xxxhdpi',exist_ok=True);os.makedirs(R+'/drawable-xxhdpi',exist_ok=True)
i.resize((432,432),Image.LANCZOS).save(R+'/mipmap-xxxhdpi/ic_bg.webp',quality=94,method=6)
m=n//6;d=576;c=i.crop((m,m,n-m,n-m)).resize((d,d),Image.LANCZOS)
M=Image.new('L',(d*4,d*4));ImageDraw.Draw(M).ellipse((4,4,d*4-4,d*4-4),fill=255);s=Image.new('RGBA',(864,864));s.paste(c,(144,144),M.resize((d,d),Image.LANCZOS));s.save(R+'/drawable-xxhdpi/splash_mark.webp',quality=94,method=6)
