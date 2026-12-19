#!/usr/bin/env python3
"""Validate *present* audio assets for the app and distinguish from link-only candidates."""
from __future__ import annotations
import hashlib
import json
import pathlib
import sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
manifest=json.loads((ROOT/'assets/audio/available.json').read_text(encoding='utf-8'))
segment_index=json.loads((ROOT/'assets/audio/segments/index.json').read_text(encoding='utf-8'))
catalog=json.loads((ROOT/'sources/audio/recording-sources.json').read_text(encoding='utf-8'))
sources={x['relative_path']:x for x in catalog['open_licensed_downloads']}
segments={x['path']:x for x in segment_index['items']}
def verify(ok,msg):
    if not ok: raise ValueError(msg)
seen=set()
for x in manifest['items']:
    p=ROOT/x['path']
    verify(x['path'] not in seen,'Duplicate path '+x['path']); seen.add(x['path'])
    verify(p.is_file(),'Missing actual audio '+x['path'])
    data=p.read_bytes()
    verify(len(data)==x['bytes'],'Changed bytes '+x['path'])
    if x.get('sha256'):
        verify(hashlib.sha256(data).hexdigest()==x['sha256'],'Changed SHA-256 '+x['path'])
    verify(data.startswith(b'OggS') if p.suffix in ('.ogg','.oga') else (data.startswith(b'ID3') or data[0:1]==b'\xff'), 'Invalid audio header '+x['path'])
    verify(x.get('license') and x.get('source_page') and x.get('author'),'Missing credit '+x['path'])
    if x['kind']=='derived_excerpt':
        verify(x['path'] in segments,'Missing segment metadata '+x['path'])
        verify((ROOT/x['parent']).is_file(),'Missing source parent '+x['parent'])
        verify(x['transcript_verified'] is False,'Unverified transcript mislabelled')
    else:
        verify(x['path'] in sources,'Uncatalogued original '+x['path'])
        source=sources[x['path']]
        if source.get('download', {}).get('type') == 'publisher_mp3_transcoded':
            verify(source.get('local_sha256') == hashlib.sha256(data).hexdigest(), 'Publisher local SHA-256 mismatch '+x['path'])
            verify(source.get('license') == x.get('license') == 'CC-BY-4.0' and source.get('author') == x.get('author'), 'Publisher source licence/author mismatch '+x['path'])
            verify(len(source.get('source_sha256', '')) == 64 and source.get('source_bytes', 0) > 0 and source.get('conversion'), 'Publisher original provenance missing '+x['path'])
            verify(source.get('acoustic_review') == 'pending' and x.get('transcript_verified') is False, 'Unreviewed source overstated '+x['path'])
        if source.get('commons_sha1'):
            verify(hashlib.sha1(data).hexdigest()==source['commons_sha1'],'Commons SHA-1 mismatch '+x['path'])
            verify(len(data)==source['commons_size_bytes'],'Commons size mismatch '+x['path'])
verify(sum(x['kind']=='original_recording' for x in manifest['items'])==manifest['counts']['original'],'Original total mismatch')
verify(sum(x['kind']=='derived_excerpt' for x in manifest['items'])==manifest['counts']['derived'],'Excerpt total mismatch')
verify(len(manifest['items'])==manifest['counts']['total'],'Total mismatch')
verify(len(segments)==manifest['counts']['derived'],'Segment metadata mismatch')
print(json.dumps({'status':'PASS','full':manifest['counts']['original'],'clips':manifest['counts']['derived'],'total':len(seen)}))
