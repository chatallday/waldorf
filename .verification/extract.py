import re, json
with open('public/documents/Waldorf Reading Guide Full 2.html', 'r', encoding='utf-8') as f:
    content = f.read()
match = re.search(r'var SECTIONS=(\[.*?\]);', content, re.DOTALL)
if match:
    sections_json = match.group(1)
    data = json.loads(sections_json)
    print('Number of sections:', len(data))
    for s in data:
        print('  Section:', s['id'], '-', s['t'], '(', len(s['b']), 'books)')
    with open('src/data/waldorfReadingGuide.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print('Saved to src/data/waldorfReadingGuide.json')
else:
    print('SECTIONS not found')