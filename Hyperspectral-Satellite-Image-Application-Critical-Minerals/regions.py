"""Leaflet latitude/longitude selections → source pixels. Pixel centers define inclusion."""
import numpy as np
from pyproj import Transformer
from rasterio.windows import Window
from shapely import Polygon, box, contains_xy, segmentize

LIMIT = 256


def latlon(crs, xy):
    lon, lat = Transformer.from_crs(crs, 4326, always_xy=True).transform(*xy)
    if not np.isfinite([lon,lat]).all():
        raise ValueError('Invalid coordinate transform.')
    return [lat,lon]


def selection(region):
    if not isinstance(region,dict) or region.get('type') not in ('rectangle','polygon'):
        raise ValueError('Draw a rectangle or polygon.')
    rect = region['type']=='rectangle'
    points = region.get('bounds' if rect else 'coords')
    if not isinstance(points,list) or not (len(points)==2 if rect else 3<=len(points)<=2048):
        raise ValueError('Invalid number of region vertices.')
    for pt in points:
        if (not isinstance(pt,list) or len(pt)!=2 or any(type(v) not in (float,int) for v in pt)
                or not (-90<=pt[0]<=90 and -180<=pt[1]<=180)):
            raise ValueError('Expected latitude and longitude in degrees.')
    if rect:
        (s,w),(n,e)=points
        if s>=n or w>=e:
            raise ValueError('Draw a non-empty rectangle.')
        shape=box(w,s,e,n)
    else:
        shape=Polygon([(lon,lat) for lat,lon in points])
    if not shape.is_valid or shape.area<=0 or shape.bounds[2]-shape.bounds[0]>=180:
        raise ValueError('Draw a non-crossing region within one scene.')
    return shape


def source_window(src, region):
    W,H=src.width,src.height
    if region is None:
        w,h=min(W,LIMIT),min(H,LIMIT)
        window=Window((W-w)//2,(H-h)//2,w,h)
        inside=np.ones((h,w),dtype=bool)
        outline=None
    else:
        shape=selection(region)
        outline=[[lat,lon] for lon,lat in shape.exterior.coords]
        # Densify before projecting the edges; work in pixel space even for rotated rasters.
        edges=segmentize(shape,max(0.005,shape.length/8192))
        lon,lat=edges.exterior.xy
        x,y=Transformer.from_crs(4326,src.crs,always_xy=True).transform(lon,lat)
        if not np.isfinite([x,y]).all():
            raise ValueError('Selection is outside this coordinate system.')
        inv=~src.transform
        poly=Polygon([inv*(u,v) for u,v in zip(x,y)])
        if not poly.is_valid or not box(-1e-6,-1e-6,W+1e-6,H+1e-6).covers(poly):
            raise ValueError('Selection extends outside this scene. Draw entirely inside the scene outline.')
        left,top,right,bottom=poly.bounds
        c,r=max(0,int(np.floor(left+1e-7))),max(0,int(np.floor(top+1e-7)))
        w,h=int(np.ceil(right-1e-7))-c,int(np.ceil(bottom-1e-7))-r
        if max(w,h)>LIMIT:
            raise ValueError(f'Selection spans {w} × {h} pixels. Draw a smaller area (maximum {LIMIT} × {LIMIT}).')
        if min(w,h)<1:
            raise ValueError('Selection contains no pixel centers. Draw a larger area.')
        window=Window(c,r,w,h)
        inside=contains_xy(poly,np.arange(w)[None,:]+c+.5,np.arange(h)[:,None]+r+.5)
        if not inside.any():
            raise ValueError('Selection contains no pixel centers. Draw a larger area.')
    geo=dict(type=region['type'] if region else 'center',outline=outline,
             footprint=[latlon(src.crs,src.transform*p) for p in [(0,0),(W,0),(W,H),(0,H)]],
             pixels=int(inside.sum()),row=int(window.row_off),col=int(window.col_off),
             crs=str(src.crs),transform=list(src.window_transform(window))[:6])
    return window,inside,geo
