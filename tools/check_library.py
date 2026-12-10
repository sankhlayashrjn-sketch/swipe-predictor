# Independent checker: reads the saved file only and tests every rule.
import json, sys, collections
d=json.load(open(sys.argv[1])); v=d['videos']; errs=[]
VERIFIED={'ReelShort','DramaWave','DramatizeMe','iDrama'}
ids=[x['id'] for x in v]
if len(ids)!=len(set(ids)): errs.append('duplicate videos')
g=collections.Counter(x['genre'] for x in v)
if len(g)<5: errs.append(f'only {len(g)} genres')
for k,n in g.items():
    if n<3 or n>5: errs.append(f'{k}: {n} videos (want about 4)')
for x in v:
    t=x['id']
    if x['channel'] not in VERIFIED: errs.append(t+' channel not in verified list')
    if x['viewCount']<300000: errs.append(t+' under 300K views')
    if not 360<=x['lengthSeconds']<=1800: errs.append(t+' length outside 6-30 min')
    if len(x['heatmap'])!=100: errs.append(t+f" heatmap has {len(x['heatmap'])} points")
    if abs(x['bucketSec']*100-x['lengthSeconds'])>x['lengthSeconds']*0.02: errs.append(t+' heatmap slices do not add up to video length (copy error?)')
    vals=[p['intensity'] for p in x['heatmap']]
    if max(vals)!=1 or min(vals)<0 or min(vals)>0.05: errs.append(t+' heatmap not scaled 0-1 as expected')
    if not x['hasCaptions']: errs.append(t+' no captions')
print('PASS' if not errs else 'FAIL'); [print(' -',e) for e in errs]
print({k:n for k,n in g.items()}); print('channels:',dict(collections.Counter(x['channel'] for x in v)))
print('views min/max:',min(x['viewCount'] for x in v),max(x['viewCount'] for x in v))
