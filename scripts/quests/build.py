"""Builds the city quest migration and the list of quest cities from tasks.txt and places.txt.

python3 scripts/quests/build.py supabase/migrations/<name>.sql
Every place gets 9 of the 12 tasks for its kind, spread evenly within a city.
"""
import json, pathlib, sys

HERE = pathlib.Path(__file__).parent
q = lambda s: "'" + s.replace("'", "''") + "'"
tasks, places, cities = {}, [], []
for line in (HERE / 'tasks.txt').read_text().splitlines():
    if line and not line.startswith('#'):
        kind, tier, *rest = line.split('|')
        tasks.setdefault(kind, {'e': [], 's': []})[tier].append(rest)
rows = []
for kind, t in tasks.items():
    # A friend task on every fourth position, so every run of nine contains two or three.
    order = []
    for i in range(3):
        order += t['e'][i * 3:i * 3 + 3] + [t['s'][i]]
    for n, (minutes, *texts) in enumerate(order):
        tier = 'social_light' if n % 4 == 3 else 'explore'
        rows.append(f"  ({q(kind)}, {n}, {q(tier)}, {minutes}, " + ', '.join(map(q, texts)) + ')')
count = {}
for line in (HERE / 'places.txt').read_text().splitlines():
    if line.startswith('## '):
        cities.append(line.split()[1]); count = {}
    elif line and not line.startswith('#'):
        for name in line[2:].split(';'):
            n = count.get(line[0], 0); count[line[0]] = n + 1
            places.append(f"  ({q(cities[-1])}, {q(line[0])}, {n}, {(n * 9 + len(cities) * 5) % 12}, {q(name.strip())})")
sql = (HERE / 'template.sql').read_text().replace('/*TASKS*/', ',\n'.join(rows)).replace('/*PLACES*/', ',\n'.join(places))
pathlib.Path(sys.argv[1]).write_text(sql)
(HERE.parent.parent / 'src/lib/questCities.json').write_text(json.dumps(cities) + '\n')
print(len(cities), 'cities', len(places), 'places', len(places) * 9, 'quests')
