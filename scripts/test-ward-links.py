"""Check ward destinations and the order of illustrations on ward home pages."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
atlas = (root / 'local/index.html').read_text().split('<div id="frame">')[1].split('</svg>')[0]
links = re.findall(r'<a [^>]*href="(/[^"]+)" aria-label="([^"]+区)">', atlas)
assert len(links) == 44
destinations = {name: url for url, name in links}
links = []
for city, slug, count in [('神戸市', 'kobe', 9), ('大阪市', 'osaka', 24), ('京都市', 'kyoto', 11)]:
    html = (root / slug / 'index.html').read_text()
    chart = html.split('<svg id="atlas"')[1].split('</svg>')[0]
    wards = re.findall(r'<a href="([^"]+)" aria-label="([^"]+区)">', chart)
    assert len(wards) == count
    for url, ward in wards:
        assert destinations[city + ward] == f"/{slug}/?ward={url.strip('/').split('/')[-1]}"
        links.append((url, city + ward))
assert len(dict(links)) == 44
for url, name in links:
    page = (root / url.strip('/') / 'index.html').read_text()
    header = page.split('</header>')[0]
    assert header.count('class="atlas-cover ') == header.count('class="atlas-view ') == 1, url
    assert 'city-hero' not in header and '神戸市全体の表紙・街並み' not in header
    title = header.index(f'<h1 class="city-title">{name}</h1>')
    assert header.index('class="atlas-cover ') < title < header.index('class="atlas-view ')
