"""Build compact India locality search shards from GeoNames exports (CC BY 4.0).

Usage: python build-localities.py <download-directory> <output-directory>
Inputs: IN.zip, admin1CodesASCII.txt and admin2Codes.txt from GeoNames.
"""
import collections
import json
import math
import pathlib
import re
import sys
import unicodedata
import zipfile

source, output = map(pathlib.Path, sys.argv[1:3])
output.mkdir(parents=True, exist_ok=True)

def admin(filename):
    return {p[0]: p[2] for line in (source / filename).read_text().splitlines()
            if (p := line.split('\t')) and p[0].startswith('IN.') and len(p) > 2}

states, districts = admin('admin1CodesASCII.txt'), admin('admin2Codes.txt')
with zipfile.ZipFile(source / 'IN.zip') as archive:
    rows = [r for line in archive.read('IN.txt').decode().splitlines()
            if (r := line.split('\t'))[6] == 'P' and r[7] not in ('PPLQ', 'PPLH')]

# Include Rajasthan, populated towns nationwide, and neighbourhoods around
# larger cities. The small grid makes the proximity check inexpensive.
grid = collections.defaultdict(list)
for r in rows:
    if int(r[14] or 0) >= 100000:
        lat, lon = map(float, r[4:6])
        grid[(math.floor(lat * 10), math.floor(lon * 10))].append((lat, lon))

def near_city(lat, lon):
    x, y = math.floor(lat * 10), math.floor(lon * 10)
    scale = math.cos(math.radians(lat))
    return any((lat-a)**2 + ((lon-b)*scale)**2 <= (15/111)**2
               for i in range(x-2, x+3) for j in range(y-2, y+3)
               for a,b in grid.get((i,j), ()))

shards = collections.defaultdict(list)
seen = set()
for r in rows:
    lat, lon = map(float, r[4:6])
    if not (r[10] == '24' or int(r[14] or 0) >= 1000 or r[7] == 'PPLX' or near_city(lat, lon)):
        continue
    name = r[2].strip()
    key = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    if not re.match('[a-z]', key):
        continue
    state = states.get('IN.' + r[10], '')
    district = districts.get('IN.' + r[10] + '.' + r[11], '')
    item = (name, round(lat, 4), round(lon, 4), district, state)
    if item in seen:
        continue
    seen.add(item)
    shards[key[0]].append(item)
for letter, entries in shards.items():
    entries.sort(key=lambda x: (x[0].lower(), x[3], x[4]))
    (output / (letter + '.json')).write_text(json.dumps(entries, ensure_ascii=False, separators=(',', ':')))
print('Localities:', len(seen), 'shards:', len(shards), 'bytes:', sum(p.stat().st_size for p in output.glob('*.json')))
