"""45 second JameenGhar video. Only use approved public photos and footage."""
from pathlib import Path
import subprocess,tempfile
import imageio_ffmpeg, numpy as np, soundfile as sf, qrcode
from PIL import Image,ImageDraw,ImageFont
from kokoro_onnx import Kokoro
BASE=Path(__file__).resolve().parent
FF=imageio_ffmpeg.get_ffmpeg_exe()
def render(f,url,out,logo,source=None,photos=(),vatika=False,mb=9):
    if not source and not photos: raise ValueError("Approved media required")
    if not url.startswith('https://jameenghar.com/'): raise ValueError("Official property URL required")
    gold='#efc276'; white='#fff1dc'
    def card(tag,lines,step,qr=False):
        a=Image.new('RGB',(1080,1920),'#0e0c0b')
        d=ImageDraw.Draw(a)
        for i in [35,44]:d.rectangle((i,i,1080-i,1920-i),outline='#9b7b48',width=2)
        def label(s,y,size,col=white):
            while True:
                font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Georgia.ttf',size)
                if d.textlength(s,font=font)<925:break
                size-=2
                if size<19:raise ValueError('Shorten public details')
            d.text((540,y),s,font=font,anchor='mm',fill=col)
        label('J A M E E N G H A R',172,38,gold)
        d.line((350,240,730,240),fill=gold,width=2)
        if qr:
            q=qrcode.QRCode(box_size=11,border=4);q.add_data(url);q.make()
            im=q.make_image().convert('RGB');a.paste(im,((1080-im.width)//2,650))
            label('Scan to view the property',520,63)
            label('JameenGhar.com',1350,88,gold)
            with Image.open(logo) as brand:
                brand=brand.convert('RGB').resize((380,380)).crop((0,100,380,265))
                a.paste(brand,(350,1460))
        else:
            label(tag,580,45,gold)
            for i,txt in enumerate(lines):label(txt,815+177*i,87 if i==0 else 63,gold if i==1 else white)
            d.line((270,1480,810,1480),fill=gold,width=2)
            label('JameenGhar.com',1600,51)
        for i in range(7):d.rectangle((178+i*105,1760,260+i*105,1766),fill=gold if i<=step else '#554333')
        return a
    def media_layer():
        a=Image.new('RGBA',(1080,1920))
        d=ImageDraw.Draw(a)
        d.rectangle((0,0,1080,312),fill='#0e0c0b')
        d.rectangle((0,1570,1080,1920),fill='#0e0c0b')
        for y in (311,1570):d.line((38,y,1042,y),fill=gold,width=3)
        for txt,y,size in [('JameenGhar.com',189,79),('Vatika Road, Jaipur' if vatika else place,1688,67),('25 × 10 ft   ·   250 sq ft' if vatika else area,1794,51)]:
            while size>=20:
                font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Georgia.ttf',size)
                if d.textlength(txt,font=font)<950: break
                size-=2
            if size>=20:d.text((540,y),txt,anchor='mm',font=font,fill=gold if y!=1688 else white)
        return a
    price=f.get('price')
    amount=('INR '+format(price,',.0f')) if price else 'Enquire for price'
    area=f.get('area','')
    place=' · '.join(filter(None,[f.get('locality'),f.get('city')]))
    details=[amount,place,area,'Road width · '+f['roadWidth'] if f.get('roadWidth') else f.get('propertyType','')]
    if vatika: details=['₹35 Lakh','Vatika Road, Jaipur','Corner plot · 120 ft road','250 sq ft · ₹14,000 / sq ft']
    slides=[card('P R O P E R T Y   D E T A I L S',details,2),
        card('0 1   /   V I S I T',['JameenGhar.com','Open Buyer Dashboard'],3),
        card('0 2   /   C R E A T E',['Buyer Dashboard','Submit a new requirement','Verify your email'],4),
        card('0 3   /   I N T E R E S T',['Enquire Now','Submit Enquiry','When chat opens,','open Conversations'],5),
        card('',[],6,True)]
    script=[(.4,3.8,'ज़मीन घर में आपका स्वागत है।'),
        (4.35,10.7,'जयपुर में दुकान के लिए कॉर्नर प्लॉट तलाश रहे हैं?' if vatika else 'इस प्रॉपर्टी की तस्वीरें और जानकारी देखिए।'),
        (11,17.7,'वाटिका रोड पर, एक सौ बीस फीट चौड़ी सड़क। माप पच्चीस बाई दस फीट।' if vatika else 'जगह और कीमत की जानकारी लिस्टिंग में देख सकते हैं।'),
        (18.1,24.9,'कीमत पैंतीस लाख रुपये। यानी चौदह हज़ार रुपये प्रति वर्ग फीट।' if vatika else 'साइट विज़िट से पहले, कीमत और माप की पुष्टि कर लें।'),
        (25,29.95,'पसंद आई? ज़मीन घर डॉट कॉम पर बायर डैशबोर्ड खोलिए।'),
        (30,34.95,'अपनी ज़रूरत दर्ज कीजिए। ईमेल वेरिफाई करके डैशबोर्ड बनाइए।'),
        (35,39.95,'प्रॉपर्टी पर इन्क्वायर नाउ दबाइए और अपनी दिलचस्पी बताइए।'),
        (40,44.95,'जवाब आने पर, पोस्ट करने वाले से चैट में सीधे बात कीजिए।')]
    voice=Kokoro(str(BASE/'models/kokoro-v1.0.int8.onnx'),str(BASE/'models/voices-v1.0.bin'))
    audio=np.zeros(45*24000);spoken=0
    for start,end,text in script:
        clip,rate=voice.create(text,voice='hf_beta',speed=.94,lang='hi')
        idx=np.where(abs(clip)>.007)[0];clip=clip[max(0,idx[0]-250):idx[-1]+250]
        size=round((end-start)*24000)
        if len(clip)>size:
            clip,rate=voice.create(text,voice='hf_beta',speed=min(1.22,.97*len(clip)/size),lang='hi')
        if rate!=24000 or len(clip)>size: raise ValueError('Shorten narration: '+text)
        pos=round(start*rate);audio[pos:pos+len(clip)]=clip;spoken+=len(clip)/rate
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp);sf.write(tmp/'audio.wav',audio,24000)
        args=[FF,'-nostdin','-loglevel','error','-n','-i',str(BASE/'gold-intro.mp4')]
        filters=[];labels=[]
        def section(path,n,still,media=False):
            i=len(labels)
            if i:
                args.extend((['-loop','1','-framerate','30'] if still else ['-stream_loop','-1'])+['-i',str(path)])
            fit='scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x0e0c0b'
            if media: fit=fit.replace('scale=1080:1920','scale=1080:1256')
            fx=f'[{i}:v]fps=30,trim=end_frame={n},setpts=PTS-STARTPTS,{fit},setsar=1,format=yuv420p'
            if media:
                fx+=f',fade=in:d=0.22,fade=out:st={n/30-.22}:d=0.22'
            elif i:fx+=',fade=in:d=0.22'
            filters.append(fx+f'[s{i}]');labels.append(f'[s{i}]')
        section(None,120,False)
        items=[(p,True) for p in photos[:5]]
        if source:items.append((source,False))
        frames=210 if source and photos else 420
        for i,(path,still) in enumerate(items):
            n=210 if not still and photos else (frames*(i+1)//min(5,len(photos))-frames*i//min(5,len(photos)) if still else 420)
            section(path,n,still,True)
        for i,a in enumerate(slides):
            file=tmp/f'{i}.png';a.save(file);section(file,210 if i==0 else 150,True)
        media_layer().save(tmp/'frame.png')
        args+=['-i',str(tmp/'frame.png'),'-i',str(tmp/'audio.wav')]
        filters.append(''.join(labels)+f'concat=n={len(labels)}:v=1:a=0[all];[all][{len(labels)}:v]overlay=enable=between(t\\,4\\,17.999)[v]')
        bitrate=int(mb*8388608/45*.83)-128000
        if bitrate<300000:raise ValueError('Insufficient size budget')
        subprocess.run(args+['-filter_complex',';'.join(filters),'-map','[v]','-map',f'{len(labels)+1}:a','-af','loudnorm=I=-16:TP=-1.5:LRA=9','-ar','48000','-c:v','libx264','-preset','veryfast','-b:v',str(bitrate),'-maxrate',str(bitrate),'-bufsize',str(bitrate*2),'-c:a','aac','-b:a','128k','-movflags','+faststart','-t','45',str(out)],check=True)
        if Path(out).stat().st_size>mb*1048576:raise ValueError('File too large')
    return dict(output=str(out),durationSeconds=45,voiceSeconds=round(spoken,2),privacyReview='required')
