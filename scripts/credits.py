"""Refresh the static, no-network source directory in credits.html."""
from collections import defaultdict
from html import escape
import json
import re
from urllib.parse import unquote, urlsplit
from check_sources import inventory, ROOT

START, END = '<!-- directory start -->', '<!-- directory end -->'


def directory():
    release = (ROOT/'src/release-data.js').read_text().split('const release01=', 1)[1]
    entries = json.JSONDecoder().raw_decode(release)[0]['files']
    titles = defaultdict(list)
    for kind, name, agency, _, path, video in entries:
        for key in (path, video):
            if key:
                titles[key].append((agency or 'Agency unlisted') + ' · ' + name)
    clips = {'2VN3omlVqxk':'Tetra, Blob and Bright Star', '3IBIJk2Pirk':'Tic Tac and Beam',
             '735HfB84O54':'Cylinder', 'aPYUrXe8kzk':'Manta Ray'}
    collections = {'www.kaggle.com':'Kaggle datasets · exact practice listing unverified',
                   'd3js.org':'D3.js · Mike Bostock and contributors',
                   'skywatcher.ai':'Skywatcher · Tetra',
                   'archives.library.rice.edu':'Haines · Rice University',
                   'archiveswest.orbiscascade.org':'Haines · University of Wyoming',
                   'library.osu.edu':'Jones · Ohio State University',
                   'lib.arizona.edu':'McDonald · University of Arizona',
                   'libguides.bemidjistate.edu':'Bemidji State University · archive guide',
                   'www.aaro.mil':'AARO · reporting trends through October 2024',
                   'www.dpiarchive.com':'Disclosure Project Intelligence Archive',
                   'www.naturalearthdata.com':'Natural Earth',
                   'www.geonames.org':'GeoNames',
                   'www.openstreetmap.org':'OpenStreetMap contributors · copyright',
                   'creativecommons.org':'CC BY 4.0'}
    groups = defaultdict(list)
    for url in sorted(inventory()):
        parsed = urlsplit(url)
        host = parsed.hostname
        key = parsed.path.rstrip('/').split('/')[-1]
        title = collections.get(host) or unquote(key).replace('-', ' ').replace('_', ' ') or host
        group = 'Institutions, terms and research'
        if host == 'www.youtube.com':
            group = 'YouTube references'
            title = 'Skywatcher · ' + clips[parsed.query.split('=')[-1]]
        elif host == 'www.dvidshub.net':
            group = 'DVIDS video and audio'
            title = ' / '.join(titles[key]) + ' · ' + key
        elif host == 'www.war.gov':
            group = 'PURSUE documents and images'
            if key in titles:
                title = ' / '.join(dict.fromkeys(titles[key]))
            elif key in ('index.html','01'):
                title = 'Release 01 · ' + ('announcement' if key=='index.html' else 'official portal')
        elif host == 'drstevengreer.com':
            group = 'Greer library and records'
        elif host == 'disclosurearchives.com':
            group = 'Disclosure Archives releases and data'
        groups[group].append(f'<li><a href="{escape(url)}">{escape(title)}<span>{escape(host)}</span></a></li>')
    for name in sorted(groups):
        links = groups[name]
        yield f'<details><summary data-category="{escape(name)}">{escape(name)} · <span>{len(links)}</span></summary><ul>'
        yield from links
        yield '</ul></details>'


def render(html):
    before, rest = html.split(START)
    _, after = rest.split(END)
    return '\n'.join([before+START, *directory(), END+after])


if __name__ == '__main__':
    page = ROOT/'credits.html'
    page.write_text(render(page.read_text()))
