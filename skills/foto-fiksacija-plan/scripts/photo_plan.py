"""Read survey EXIF/contact sheets and build a calibrated offline photo-plan viewer."""
from pathlib import Path
import argparse, base64, csv, html, json, math

EXTENSIONS={'.jpg','.jpeg','.png','.heic','.heif','.tif','.tiff','.webp'}

def image_runtime():
    from PIL import Image, ImageOps, ImageDraw
    import pillow_heif
    pillow_heif.register_heif_opener()
    return Image, ImageOps, ImageDraw

def decimal(gps,key,ref):
    value=gps.get(key)
    if not value or len(value)!=3: return None
    result=sum(float(v)/d for v,d in zip(value,[1,60,3600]))
    return -result if gps.get(ref) in ('S','W') else result

def scan(args):
    Image,ImageOps,ImageDraw=image_runtime()
    work=Path(args.work).resolve();work.mkdir(parents=True,exist_ok=True)
    previews=work/'previews';previews.mkdir(exist_ok=True)
    photos,failures=[],[]
    for si,spec in enumerate(args.set):
        name,sep,path=spec.partition('=')
        if not sep or not name or not Path(path).is_dir(): raise ValueError('--set must be Name=<existing photo folder>')
        prefix=chr(65+si) if si<26 else f'S{si+1}_'
        files=sorted(p for p in Path(path).resolve().rglob('*') if p.is_file() and p.suffix.lower() in EXTENSIONS)
        current=[]
        for i,source in enumerate(files,1):
            ident=f'{prefix}{i:03d}'
            try:
                with Image.open(source) as im:
                    ex=im.getexif();gps=ex.get_ifd(34853) if 34853 in ex else {};details=ex.get_ifd(34665) if 34665 in ex else {}
                    cached=previews/f'{ident}.jpg'
                    thumb=ImageOps.exif_transpose(im);thumb.thumbnail((1200,900));thumb.convert('RGB').save(cached,quality=88)
                    r=dict(id=ident,set=name,filename=source.name,path=str(source),preview=str(cached),captured=str(details.get(36867,ex.get(306,''))),latitude=decimal(gps,2,1),longitude=decimal(gps,4,3),bearing=float(gps[17]) if 17 in gps else None,bearing_reference=str(gps.get(16,'')),accuracy=float(gps[31]) if 31 in gps else None)
                    if r['accuracy'] is not None and (not math.isfinite(r['accuracy']) or r['accuracy']<0): r['accuracy']=None
                    if r['bearing'] is not None and not math.isfinite(r['bearing']): r['bearing']=None
                    if r['latitude'] is not None and (r['longitude'] is None or not(-90<=r['latitude']<=90 and -180<=r['longitude']<=180)): raise ValueError('Invalid GPS coordinates')
                    photos.append(r);current.append(r)
            except Exception as e: failures.append(dict(id=ident,path=str(source),error=str(e)))
        for start in range(0,len(current),24):
            sheet=Image.new('RGB',(1440,1200),'white');dr=ImageDraw.Draw(sheet)
            for j,r in enumerate(current[start:start+24]):
                with Image.open(r['preview']) as im:
                    im.thumbnail((350,170));x=(j%4)*360;y=(j//4)*200;sheet.paste(im,(x+(350-im.width)//2,y));dr.text((x+5,y+174),f"{r['id']} {r['filename'][:44]}",fill='black')
            sheet.save(work/f'{prefix}_contact_{start//24+1:02d}.jpg',quality=90)
    (work/'photos.json').write_text(json.dumps(photos,ensure_ascii=False,indent=2),encoding='utf8')
    (work/'scan_errors.json').write_text(json.dumps(failures,ensure_ascii=False,indent=2),encoding='utf8')
    print(json.dumps(dict(photos=len(photos),gps=sum(r['latitude'] is not None for r in photos),failures=len(failures),manifest=str(work/'photos.json'))))
    if failures: raise SystemExit('Inspect scan_errors.json: some source images could not be read.')

def solve(matrix,rhs):
    a=[list(row)+[v] for row,v in zip(matrix,rhs)]
    for i in range(3):
        pivot=max(range(i,3),key=lambda k:abs(a[k][i]));a[i],a[pivot]=a[pivot],a[i]
        if abs(a[i][i])<1e-12: raise ValueError('Calibration anchors are collinear or degenerate')
        div=a[i][i];a[i]=[v/div for v in a[i]]
        for j in range(3):
            if j!=i:
                factor=a[j][i];a[j]=[x-factor*y for x,y in zip(a[j],a[i])]
    return [a[i][3] for i in range(3)]

def calibration(c):
    if c['method']=='north_up_scale':
        a=c['anchor'];s=72/25.4*1000/float(c['scale_denominator'])
        if s<=0: raise ValueError('Source scale must be positive')
        return (lambda e,n:(a['x']+(e-a['e'])*s,a['y']-(n-a['n'])*s)),(s,0,0,-s),'Approximate north-up registration using the stated source scale',None
    if c['method']!='anchors': raise ValueError('Unknown calibration method')
    anchors=c['anchors']
    if len(anchors)<3: raise ValueError('At least three non-collinear anchors required')
    e0,n0=anchors[0]['e'],anchors[0]['n'];rows=[[a['e']-e0,a['n']-n0,1] for a in anchors]
    normal=[[sum(r[i]*r[j] for r in rows) for j in range(3)] for i in range(3)]
    cx=solve(normal,[sum(r[i]*a['x'] for r,a in zip(rows,anchors)) for i in range(3)])
    cy=solve(normal,[sum(r[i]*a['y'] for r,a in zip(rows,anchors)) for i in range(3)])
    project=lambda e,n:(cx[0]*(e-e0)+cx[1]*(n-n0)+cx[2],cy[0]*(e-e0)+cy[1]*(n-n0)+cy[2])
    residual=max(math.hypot(project(a['e'],a['n'])[0]-a['x'],project(a['e'],a['n'])[1]-a['y']) for a in anchors)
    return project,(cx[0],cx[1],cy[0],cy[1]),f'Registered from {len(anchors)} coordinate anchors',residual

def build(args):
    import pymupdf as fitz
    from pyproj import CRS,Transformer,Geod
    config_path=Path(args.config).resolve();cfg=json.loads(config_path.read_text(encoding='utf-8-sig'))
    manifest=Path(args.manifest).resolve();all_photos=json.loads(manifest.read_text(encoding='utf-8-sig'));ids=cfg['include_ids']
    if len(ids)!=len(set(ids)): raise ValueError('Duplicate selected IDs')
    lookup={p['id']:p for p in all_photos}
    if len(lookup)!=len(all_photos): raise ValueError('Manifest IDs must be unique')
    missing=set(ids)-lookup.keys()
    if missing: raise ValueError(f'Unknown selected IDs: {sorted(missing)}')
    manual_only=cfg['calibration']['method']=='manual_only'
    if manual_only:
        crs=None;tr=None;project=None;matrix=(1,0,0,1);registration='Manual locations in drawing coordinates';residual=None
    else:
        crs=CRS.from_user_input(cfg['crs'])
        if not crs.is_projected or any(abs(a.unit_conversion_factor-1)>1e-8 for a in crs.axis_info): raise ValueError('Plan CRS must be projected in metres')
        tr=Transformer.from_crs(4326,crs,always_xy=True);project,matrix,registration,residual=calibration(cfg['calibration'])
    a,b,c,d=matrix
    if abs(a*d-b*c)<1e-12: raise ValueError('Degenerate calibration transform')
    crop=fitz.Rect(cfg['crop'])
    if crop.width<=0 or crop.height<=0: raise ValueError('Invalid plan crop')
    data=[];manual=cfg.get('manual_positions',{});geod=Geod(ellps='WGS84')
    for ident in ids:
        r=dict(lookup[ident]);e=n=None;position=manual.get(ident)
        if position: x,y=position['x'],position['y'];source='Manual';accuracy=None
        else:
            if manual_only: raise ValueError(f'{ident}: manual_only requires a supported manual position for every selected photo')
            if r.get('latitude') is None or r.get('longitude') is None: raise ValueError(f'{ident}: no GPS or supported manual position')
            e,n=tr.transform(r['longitude'],r['latitude']);x,y=project(e,n);source='GPS';accuracy=r.get('accuracy')
        bearing=r.get('bearing');map_angle=None
        if bearing is not None and r.get('bearing_reference')=='T' and not position:
            lon2,lat2,_=geod.fwd(r['longitude'],r['latitude'],bearing,10)
            e2,n2=tr.transform(lon2,lat2);dx=a*(e2-e)+b*(n2-n);dy=c*(e2-e)+d*(n2-n);map_angle=math.degrees(math.atan2(dx,-dy))
        if not all(math.isfinite(float(v)) for v in (x,y)): raise ValueError(f'{ident}: non-finite plan location')
        cache=Path(r['preview']);cache=cache if cache.is_absolute() else manifest.parent/cache
        data.append(dict(id=ident,set=r['set'],filename=r['filename'],path=r['path'],x=x-crop.x0,y=y-crop.y0,easting=e,northing=n,bearing=bearing,bearingReference=r.get('bearing_reference',''),mapAngle=map_angle,accuracy=accuracy,positionSource=source,confidence=position.get('confidence','') if position else '',reason=position.get('reason','') if position else '',image='data:image/jpeg;base64,'+base64.b64encode(cache.read_bytes()).decode()))
    if not data: raise ValueError('No photos selected')
    pdf=Path(cfg['plan_pdf']);pdf=pdf if pdf.is_absolute() else config_path.parent/pdf
    with fitz.open(pdf) as doc:
        index=int(cfg['page'])-1
        if index<0 or index>=len(doc): raise ValueError('PDF page is outside document')
        if not doc[index].rect.contains(crop): raise ValueError('Crop extends outside the PDF page')
        plan='data:image/png;base64,'+base64.b64encode(doc[index].get_pixmap(matrix=fitz.Matrix(3,3),clip=crop).tobytes('png')).decode()
    settings=dict(title=cfg['title'],date=cfg.get('survey_date',''),source=cfg.get('source_label',pdf.name+f", page {cfg['page']}"),registration=registration,crs=crs.to_string() if crs else 'Drawing coordinates',width=crop.width,height=crop.height,metersToPlan=math.sqrt(abs(a*d-b*c)) if crs else 1,sets=list(dict.fromkeys(p['set'] for p in data)))
    template=(Path(__file__).resolve().parent.parent/'assets'/'viewer.html').read_text(encoding='utf8');public=[{k:v for k,v in p.items() if k!='path'} for p in data]
    rendered=template.replace('__PLAN__',plan).replace('__DATA__',json.dumps(dict(photos=public,settings=settings),ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')).replace('__TITLE__',html.escape(cfg['title'])).replace('__DATE__',html.escape(cfg.get('survey_date',''))).replace('__SOURCE__',html.escape(settings['source'])).replace('__CRS__',html.escape(settings['crs'])).replace('__REGISTRATION__',html.escape(registration)).replace('__WIDTH__',str(crop.width)).replace('__HEIGHT__',str(crop.height))
    target=Path(args.output).resolve();target.parent.mkdir(parents=True,exist_ok=True);target.write_text(rendered,encoding='utf8')
    fields=['id','set','filename','path','positionSource','confidence','reason','x','y','easting','northing','bearing','bearingReference','accuracy']
    with target.with_suffix('.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore');writer.writeheader();writer.writerows(data)
    print(json.dumps(dict(output=str(target),photos=len(data),outside_crop=[p['id'] for p in data if not(0<=p['x']<=crop.width and 0<=p['y']<=crop.height)],registration=registration,max_anchor_residual_points=residual,bytes=target.stat().st_size)))

def main():
    parser=argparse.ArgumentParser(description=__doc__);commands=parser.add_subparsers(dest='command',required=True)
    p=commands.add_parser('scan',help='Extract GPS/EXIF, previews and contact sheets');p.add_argument('--set',action='append',required=True,metavar='NAME=FOLDER');p.add_argument('--work',required=True);p.set_defaults(run=scan)
    p=commands.add_parser('build',help='Create offline HTML and CSV from reviewed IDs and calibration');p.add_argument('--manifest',required=True);p.add_argument('--config',required=True);p.add_argument('--output',required=True);p.set_defaults(run=build)
    args=parser.parse_args();args.run(args)

if __name__=='__main__': main()
