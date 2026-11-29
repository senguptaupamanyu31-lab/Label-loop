import json,csv,re,glob,os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','source'); L=lambda f: json.load(open(os.path.join(D,f)))
core=['source_system','record_id','revision','approval_state','retrieved_at']
problems=[]
def walk(o,path):
    if isinstance(o,dict):
        if 'meta' in o:
            for k in core:
                if not o['meta'].get(k): problems.append(f'{path}: meta missing {k}')
        for k,v in o.items(): walk(v,f'{path}.{k}')
    elif isinstance(o,list):
        for i,v in enumerate(o): walk(v,f'{path}[{i}]')
for f in sorted(glob.glob(D+'/*.json')): walk(json.load(open(f)),os.path.basename(f))
items={i['item'] for i in L('labeling_items.json')}
els={e['element']:e for e in L('content_elements.json')}
for e in els.values():
    if e['item'] not in items: problems.append('element item '+e['element'])
for l in L('dependency_links.json'):
    if l['to_element'] not in els: problems.append('link '+l['link'])
for inv in L('content_inventories.json'):
    for x in inv['expected_elements']:
        if x not in els: problems.append('inv '+x)
for t in L('templates.json'):
    for s in t['slots']:
        if s not in els: problems.append('slot '+s)
def cd(s): return (10-sum(int(c)*(3 if i%2==0 else 1) for i,c in enumerate(reversed(s)))%10)%10
for u in L('udi_master.json'):
    if cd(u['di'][:-1])!=int(u['di'][-1]): problems.append('GTIN '+u['di'])
blocks={b['content_block'] for b in L('content_blocks.json')}
for e in els.values():
    b=e['binding']
    if b.get('block') and b['block'] not in blocks: problems.append('block '+b['block'])
rows=list(csv.reader(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tests','answer_key.csv'))))
hdr=rows[0]
for r in rows[1:]:
    if len(r)!=len(hdr): problems.append(f'csv row {r[0]} has {len(r)} cols')
text=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tests','answer_key.csv')).read()
for tok in set(re.findall(r'\b(?:PEU|PUS|CEU|CUS|SHP|IFU|GL)-[A-Z]+\b',text)):
    if tok not in els and tok!='IFU-LL100': problems.append('AK id not in data: '+tok)
# keyword baseline must not hit the seeded residue text
kw=L('keyword_baseline.json')['ATT-STMETHOD']
for t in L('translations.json'):
    if t['content_block']=='CB-IFU-RESIDUE':
        hits=[k for k in kw if k.lower() in t['text'].lower()]
        if hits: problems.append(f'keyword hit in residue {t["language"]}: {hits}')
print('elements',len(els),'answer-key rows',len(rows)-1)
print('PROBLEMS:',problems or 'none')
