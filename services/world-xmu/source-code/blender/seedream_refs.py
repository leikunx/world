"""Build explicitly labelled derivatives from the saved Jimeng generation batch."""
import json,hashlib
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[2]
D=ROOT/'data/survey'
A=ROOT/'source-code/frontend-web-ux/public/assets'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    out=ROOT/'artifacts/rebuild/astra'
    sources=json.loads((D/'landmarks.json').read_bytes())
    index_path=D/'seedream/index.json'
    batch=json.loads(index_path.read_bytes())
    items=batch['images']
    if [row['id'] for row in sources] != [row['id'] for row in items]:
        raise ValueError('Survey and archived image IDs differ')
    for item in items:
        key=item['id']
        path=D/f'seedream/{key}.png'
        if sha(path)!=item['original']:
            raise ValueError(f'Changed archived original: {path}')
        dest=A/f'seedream-{key}.webp'
        with Image.open(path) as image:
            image.load()
            if image.format!='PNG' or list(image.size)!=item['dimensions']:
                raise ValueError(path)
            image.convert("RGB").save(dest,quality=93,method=5)
            item['web']=sha(dest)
    # Keep original provenance and prompt digests when rebuilding derived images.
    index_path.write_text(json.dumps(batch,indent=2,ensure_ascii=False)+'\n')
    for n in range(0,len(items),5):
        sheet=Image.new("RGB",(1620,5*363),"#f0f3f0")
        draw=ImageDraw.Draw(sheet)
        for j,item in enumerate(items[n:n+5]):
            for k,path in enumerate([D/('seedream/'+item['id']+'.png'),A/('projection-'+item['id']+'.webp')]):
                with Image.open(path)as im:
                    im.thumbnail((792,332),Image.Resampling.LANCZOS)
                    sheet.paste(im,(9+k*810,j*363+25+(332-im.height)//2))
            draw.text((12,j*363+3),item['id']+'     /     Seedream 5.5',fill='#153f36',font=ImageFont.load_default(size=18))
            draw.text((820,j*363+3),'Blender',fill='#153f36',font=ImageFont.load_default(size=18))
        sheet.save(out/f'elevations-{1+n//5}.jpg',quality=90)
if __name__=='__main__':main()
