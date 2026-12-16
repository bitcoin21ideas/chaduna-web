"""Check the static site locally with Python 3.9+ and no external packages."""

import argparse
import json
import re
import sys
from collections import defaultdict
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlsplit
from xml.etree import ElementTree
from zoneinfo import ZoneInfo

from structured_data import ADDRESS, BASE, CAFE_HOURS, HUB_HOURS, PHONE, WHATSAPP, render

ROOT = Path(__file__).resolve().parents[1]
errors = []


class Page(HTMLParser):
    def __init__(self, path, source=None):
        super().__init__()
        self.path = path
        self.url = BASE + path.relative_to(ROOT).as_posix().removesuffix('index.html')
        self.ids = set()
        self.refs = []
        self.scripts = set()
        self.external_defer = None
        self.photos = []
        self.dish_id = None
        self.session_art = None
        self.descriptions = []
        self.schemas = []
        self.session_status = ''
        self.faq_count = 0
        self.fields = defaultdict(list)
        self.captures = {}
        self.sections = {}
        self.item_photos = []
        self.item_keys = []
        self.item_descriptions = []
        self.photo_names = {}
        self.controls = {}
        self.photo_links = {}
        self.anchor_tabs = {}
        self.native_picker = False
        self.alternates = {}
        self.links = []
        self.times = []
        self.current_link = None
        self.in_archive = False
        self.archived_links = set()
        self.picker = []
        self.in_picker = False
        self.canonical = self.language = self.og_image = None
        self.noindex = False
        self.heading_levels = []
        self.prices = []
        self.items = []
        self.field = None
        self.json_ld = False
        self.source = path.read_text(encoding='utf-8') if source is None else source
        self.feed(self.source)
        self.close()

    def check(self, condition, message):
        if not condition:
            errors.append(f'{self.path.relative_to(ROOT)}: {message}')

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = a.get('class', '').split()
        # Capture visible text, including nested links and emphasis, never HTML comments.
        if tag in ('h1', 'h2', 'p', 'li', 'address'):
            self.captures[tag] = (tag, [])
        for name in ('faq-question', 'faq-answer', 'pass-label', 'pass-price', 'price-tag', 'burger-address'):
            if name in classes:
                self.captures[name] = (tag, [])
        if 'menu-item' in classes:
            self.item_keys.append(a.get('data-item', ''))
            self.item_photos.append([])
            self.item_descriptions.append('')
        if 'item-description' in classes:
            self.captures['item-description'] = (tag, [])
        if 'aria-label' in a:
            for name in ('burger-btn', 'burger-sidebar', 'burger-close'):
                if name in classes:
                    self.controls[name] = a['aria-label']
            if a.get('href', '').startswith('tel:'):
                self.controls['phone'] = a['aria-label']
            if a.get('href', '').startswith('https://www.google.com/maps'):
                self.controls['map'] = a['aria-label']
        if tag == 'details' and 'lang-dropdown' in classes:
            self.native_picker = True
        if tag == 'a' and 'tab' in classes:
            self.anchor_tabs[a.get('id')] = a.get('href')
        if 'id' in a:
            self.ids.add(a['id'])
        if tag == 'html':
            self.language = a.get('lang')
        if tag in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'):
            self.heading_levels.append(int(tag[1]))
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical = a['href']
        if tag == 'link' and 'hreflang' in a:
            self.alternates[a['hreflang']] = a['href']
        if tag == 'meta' and a.get('name') == 'robots':
            self.noindex = 'noindex' in a.get('content', '').lower().replace(',', ' ').split()
        if tag == 'meta' and a.get('property') == 'og:image':
            self.og_image = a['content']
            self.refs.append(self.og_image)
        if tag == 'meta' and (a.get('name') in ('description', 'twitter:description')
                              or a.get('property') == 'og:description'):
            self.descriptions.append(a['content'])
        if 'gallery-item' in classes or ('gallery-photo' in classes and 'id' in a):
            self.dish_id = a.get('id')
        if tag == 'img' and self.current_link and '/assets/img/food/' in self.current_link:
            self.photos.append((self.current_link, a, self.dish_id))
            self.dish_id = None
        if tag == 'img' and 'winyl-art' in classes:
            self.session_art = re.sub(r'-\d+$', '', Path(a['src']).stem)
        if 'winyl-status' in classes:
            self.field = (tag, 'winyl-status')
            self.text = ''
        if tag == 'script':
            self.json_ld = a.get('type') == 'application/ld+json'
            if a.get('src'):
                # Cache versions do not change which script runs or its load order.
                src = urlsplit(urljoin(self.url, a['src']))._replace(query='', fragment='').geturl()
                self.scripts.add(src)
                if 'defer' in a and 'async' not in a:
                    if not src.startswith(BASE):
                        self.external_defer = src
                    elif src.rsplit('/', 1)[-1] in ('lightbox.js', 'menu.js', 'gallery.js'):
                        self.check(not self.external_defer, f'{src} waits for {self.external_defer}')
        if 'faq-item' in classes:
            self.faq_count += 1
        for attr in ('href', 'src', 'data-ru-href'):
            if a.get(attr):
                self.refs.append(a[attr])
        if 'srcset' in a:
            self.refs.extend(item.split()[0] for item in a['srcset'].split(',') if item.strip())
        if a.get('id') == 'langDropdown':
            self.in_picker = True
        if tag == 'section' and a.get('id') == 'past-sessions':
            self.in_archive = True
        if tag == 'a' and 'href' in a:
            self.check('umami.track' not in a.get('onclick', ''), 'use data-track for optional analytics')
            self.current_link = urljoin(self.url, a['href'])
            link = urlsplit(self.current_link)
            if 'data-nav' in a or 'book-btn' in classes:
                self.captures['link'] = (tag, [])
                self.link_attrs = a
            if self.item_photos and link.path == '/gallery.html' and link.fragment:
                self.item_photos[-1].append(link.fragment)
                self.photo_links[self.get_starttag_text()] = link.fragment
                self.captures['photo-name'] = (tag, [])
            if self.in_archive:
                self.archived_links.add(self.current_link)
            if self.in_picker:
                self.picker.append(a)
            else:
                self.links.append(a)
        if tag == 'time' and self.url.startswith(BASE + 'winyl-sessions/'):
            self.field = (tag, a.get('datetime', ''))
            self.text = ''
        for field in ('category-price', 'item-price', 'item-name'):
            if field in classes:
                self.field = (tag, field)
                self.text = ''

    def handle_data(self, data):
        for _, parts in self.captures.values():
            parts.append(data)
        if self.json_ld:
            try:
                obj = json.loads(data)
                self.schemas.append(obj)
                self.check(isinstance(obj, dict) and '@context' in obj and '@type' in obj,
                           'expected a schema.org object with @context and @type')
            except ValueError as exc:
                self.check(False, f'invalid JSON-LD: {exc}')
        if self.field:
            self.text += data

    def handle_endtag(self, tag):
        for name, (end, parts) in list(self.captures.items()):
            if tag == end:
                value = ' '.join(''.join(parts).split())
                self.fields[name].append(value)
                if name == 'h2':
                    self.sections[len(self.items)] = value
                elif name == 'item-description':
                    if self.item_descriptions and not self.item_descriptions[-1] and value:
                        self.item_descriptions[-1] = value
                    else:
                        self.check(False, 'empty, misplaced or duplicate menu description')
                elif name == 'link':
                    self.link_attrs['text'] = value
                elif name == 'photo-name':
                    self.photo_names[urlsplit(self.current_link).fragment] = value
                del self.captures[name]
        if tag == 'section':
            self.in_archive = False
        if tag == 'a':
            self.current_link = None
        if tag == 'div':
            self.in_picker = False
        if tag == 'script':
            self.json_ld = False
        if self.field and tag == self.field[0]:
            if tag == 'time':
                value = self.field[1]
                try:
                    day = date.fromisoformat(value)
                    self.times.append((self.current_link, day))
                    self.check(self.text.strip() == f'{day:%B} {day.day}, {day.year}',
                               f'visible date does not match {value}')
                except ValueError:
                    self.check(False, f'invalid session date {value}')
            elif self.field[1] == 'winyl-status':
                self.session_status = self.text.strip()
            elif self.field[1] == 'item-name':
                self.items.append(self.text.strip())
            else:
                self.prices.append((self.field[1], len(self.items), ''.join(self.text.split())))
            self.field = None

    def check_navigation(self, pages, sitemap):
        if self.items:
            targets = {urljoin(self.url, link['href']) for link in self.picker}
            self.check(targets == set(self.alternates.values()) and len(targets) == len(self.picker),
                       'incomplete or duplicate language picker links')
            for link in self.picker:
                target = urljoin(self.url, link['href'])
                lang = link.get('lang')
                self.check(lang == link.get('hreflang') and self.alternates.get(lang) == target,
                           f'incorrect language label for {target}')
                self.check((link.get('aria-current') == 'page') == (target == self.url),
                           f'incorrect active language for {target}')
        elif self.alternates:
            self.check(any('hreflang' in a for a in self.links), 'missing language switch')
        for link in self.links:
            target = urljoin(self.url, link['href'])
            if 'hreflang' in link:
                self.check(self.alternates.get(link['hreflang']) == target and target != self.url,
                           f'incorrect language switch to {target}')
            elif self.language == 'ru' and target in pages and pages[target].language == 'en':
                russian = sitemap.get(target, {}).get('ru')
                if russian:
                    self.check(False, f'{target} should point to {russian}')
            if link.get('data-nav') == 'menu' and self.items:
                self.check(target == self.url, 'sidebar menu link changes the language')


def amounts(text):
    return re.findall(r'(\d+)\s*(?:GEL|лари)\b', text)


def check_business(pages, summaries):
    # The visible English pass cards and tasting price are the pricing references.
    passes = amounts(' '.join(pages[BASE + 'hub.html'].fields['pass-price']))
    tasting = amounts(' '.join(pages[BASE + 'wine-tasting.html'].fields['price-tag']))
    menu = pages[BASE + 'menus/menu_en.html']
    breakfast = [value for kind, index, value in menu.prices if kind == 'category-price' and index == 0]
    address = ADDRESS['streetAddress'] + ', ' + ADDRESS['addressLocality']
    address_ru = 'ул. Галактиона Табидзе 18, Тбилиси'
    monday, other, daily = ['–'.join(row[1:]) for row in (*CAFE_HOURS, *HUB_HOURS)]
    for page in pages.values():
        expected = address_ru if page.language == 'ru' and not page.items else address
        page.check(page.fields['burger-address'] == [expected] and
                   all(value.endswith(expected) for value in page.fields['address']), 'check address')
        for prefix, target in [('tel:', 'tel:' + PHONE), ('https://wa.me/', WHATSAPP)]:
            page.check({ref for ref in page.refs if ref.startswith(prefix)} == {target},
                       f'check phone link {target}')
        for text in page.descriptions + page.fields['p']:
            if '+995' in text:
                page.check(PHONE in text.replace(' ', ''), 'check displayed phone number')
        if page.items:
            page.check(page.item_photos == menu.item_photos, 'dish photo order differs from English menu')
            page.check(list(map(bool, page.item_descriptions)) == list(map(bool, menu.item_descriptions)),
                       'missing or misplaced menu description')
            page.check(list(page.sections) == list(menu.sections), 'check menu section boundaries')

    for path in ('', 'index_ru.html', 'reserve.html', 'form-submitted.html'):
        page = pages[BASE + path]
        days = ('Вторник - Воскресенье', 'Понедельник') if page.language == 'ru' else ('Tuesday - Sunday', 'Monday')
        for label, interval in zip(days, (other, monday)):
            page.check(f"{label}: {interval.replace('–', ' - ')}" in page.fields['p'], f'check {label} hours')

    for lang, note in [('en', '60+ wines by the bottle'), ('ru', 'более 60 вин в бутылках')]:
        page = pages[BASE + f'menus/menu_{lang}.html']
        page.check(any(note in p for p in page.fields['p']), 'check wines by the bottle')

    for suffix, minimum in [('.html', 'minimum 2 people'), ('_ru.html', 'от 2 человек')]:
        hub = pages[BASE + 'hub' + suffix]
        hub.check(any(daily.replace('–', '-') in p for p in hub.fields['p']), 'check hub hours')
        hub.check(len(passes) == 4 and amounts(' '.join(hub.fields['pass-price'])) == passes
                  and all(amounts(text) == passes for text in hub.descriptions), 'check hub pass prices')
        laptop = pages[BASE + 'laptop-friendly-cafe' + suffix]
        laptop.check(amounts(' '.join(laptop.fields['li'])) == passes, 'check hub pass prices')

        food = pages[BASE + 'breakfast' + suffix]
        food.check(amounts(' '.join(food.fields['li'])) == breakfast, 'check breakfast price')
        food.check(all(CAFE_HOURS[0][1] in text for text in
                       [food.descriptions[0], ' '.join(food.fields['li']), ' '.join(food.fields['faq-answer'])]),
                   'check breakfast hours')

        wine = pages[BASE + 'wine-tasting' + suffix]
        details = ' '.join(wine.fields['li'])
        wine.check(len(tasting) == 1 and all(amounts(text) == tasting for text in
                   [*wine.descriptions, ' '.join(wine.fields['price-tag']), details]), 'check tasting price')
        wine.check(minimum in details, 'check minimum group size')
        durations = re.findall(r'([\d.]+[–-]\d+) (?:hours|час)', ' '.join(wine.fields['p']))
        wine.check('1.5–2' in details and all('1.5-2' in text for text in wine.descriptions[1:])
                   and all(value == '1.5–2' for value in durations),
                   'check tasting duration')
        booking = [a['href'] for a in wine.links if 'book-btn' in a.get('class', '').split()]
        wine.check(booking and set(booking) == {'/reserve.html'}, 'check tasting booking links')

    for filename, text in summaries.items():
        def require(condition, field):
            if not condition:
                errors.append(f'{filename}: check {field}')

        phones = re.findall(r'\+995(?: *\d){9}\b', text)
        require(phones and all(n.replace(' ', '') == PHONE for n in phones)
                and set(re.findall(r'https://wa\.me/\d+', text)) == {WHATSAPP}, 'phone')
        streets = re.findall(r'\d+ Galaktion Tabidze Street', text)
        require(address in text and set(streets) == {ADDRESS['streetAddress']}, 'address')
        wine_lines = [line.lower() for line in text.splitlines() if 'by the glass' in line.lower()]
        require(wine_lines and all('house wines by the glass' in line for line in wine_lines)
                and re.search(r'60\+ [^.\n]*by the bottle', text), 'wine by glass/bottle')
        require(BASE + 'reserve.html' in text and BASE + 'wine-tasting.html' in text, 'booking links')
        intervals = re.findall(r'\d\d:\d\d–\d\d:\d\d', text.replace(' to ', '–'))
        require(sorted(intervals) == sorted([monday, other, daily] * 2)
                and re.search(r'Monday:? ' + monday, text), 'cafe and hub hours')
        include_ru = filename == 'llms.txt'
        price_lines = [line for line in text.splitlines() if 'GEL per person' in line or 'GEL/чел' in line]
        require(len(price_lines) == 2 and all(amounts(line) == tasting for line in price_lines), 'tasting price')
        require(text.count('1.5–2') == 2 and 'minimum 2 guests' in text.lower()
                and (not include_ru or 'от 2 гостей' in text), 'tasting duration or minimum group size')
        pass_lines = [line for line in text.splitlines() if any(label in line for label in
                      ('Half-day pass:', 'Day pass:', 'Weekly pass:', 'Monthly membership:', 'Коворкинг Chaduna Hub:'))]
        require(amounts(' '.join(pass_lines)) == passes * 2, 'hub pass prices')


def guest_reviews(text):
    section = text.partition('## Guest Reviews\n')[2]
    return re.split(r'^## |^---$', section, maxsplit=1, flags=re.MULTILINE)[0].strip()


def check_gallery(page, menus):
    page.check(BASE + 'assets/js/gallery.js' in page.scripts, 'missing gallery.js')
    page.check(BASE + 'assets/js/lightbox.js' in page.scripts, 'missing lightbox.js')
    crops = {path.name.removesuffix('-thumb.webp') for path in (ROOT / 'assets/img/food').rglob('*-thumb.webp')}
    page.check(crops and {Path(url).stem for url, _, _ in page.photos} == crops, 'missing full-size photo links')
    page.check(len({url for url, _, _ in page.photos}) == len(page.photos), 'duplicate full-size photo')
    dishes = set()
    for url, image, dish_id in page.photos:
        name = Path(url).stem
        expected = 'potato-with-bacon' if name == 'potato' else re.sub(r'-br$', '-bruschetta', name)
        page.check(dish_id == expected, f'expected #{expected} for {name} photo')
        if name not in ('all-dishes', 'selection', 'bruschettas'):
            dishes.add(expected)
        sources = [item.strip() for item in image.get('srcset', '').split(',')]
        page.check(image.get('sizes') and len(set(sources)) >= 2, f'missing responsive sizes for {name}')
        page.check(image.get('alt') and image.get('width') and image.get('height'),
                   f'missing alt or dimensions for {name}')
        page.check(image.get('src') in [s.partition(' ')[0] for s in sources], f'wrong fallback for {name}')
        for source in sources:
            pattern = rf'/assets/img/previews/{re.escape(name)}-thumb-(\d+)\.webp\s+\1w'
            page.check(re.fullmatch(pattern, source), f'wrong preview or width for {name}')

    for menu in menus:
        links = [urlsplit(urljoin(menu.url, a['href'])) for a in menu.links]
        gallery = [link for link in links if link.path == '/gallery.html']
        menu.check(all(parse_qs(link.query).get('lang') == [menu.language] for link in gallery),
                   'gallery link loses the menu language')
        photos = [link.fragment for link in gallery if link.fragment]
        menu.check(len(photos) == len(dishes) and set(photos) == dishes,
                   'expected one photo link per dish, including both quesadillas')


def check_winyl(pages, today):
    archive = pages[BASE + 'winyl-sessions/']
    archive.check(archive.archived_links and archive.times, 'missing session archive or dates')
    archive.check(all(urlsplit(link).path not in ('/reserve', '/reserve.html')
                      for link in archive.archived_links), 'booking link inside past sessions')
    upcoming = any(day >= today and link not in archive.archived_links for link, day in archive.times)
    if not upcoming:
        archive.check(archive.session_status, 'missing next session status')
    for page in pages.values():
        if not page.url.startswith(archive.url):
            continue
        links = {urljoin(page.url, a['href']) for a in page.links if 'data-nav' not in a}
        page.check('https://t.me/winyl_sessions' in links, 'missing Winyl announcements link')
        if page is archive:
            if not upcoming:
                page.check(not any(urlsplit(url).path in ('/reserve', '/reserve.html') for url in links),
                           'booking link without an upcoming session')
            continue
        page.check(page.session_art and page.og_image == BASE + f'assets/img/events/{page.session_art}.webp',
                   'og:image does not match the session artwork')
        dates = [day for target, day in archive.times if target == page.url]
        page.check(len(dates) == 1 and page.times == [(None, dates[0])], 'check session date against archive')
        if page.url not in archive.archived_links:
            page.check(not dates or dates[0] >= today, 'move expired session to past sessions')
            continue
        if dates:
            day = dates[0]
            label = f'{day:%B} {day.day}, {day.year}'
            descriptions = page.descriptions + [s.get('description', '') for s in page.schemas
                                                 if isinstance(s, dict) and s.get('@type') == 'WebPage']
            page.check(len(descriptions) == 4 and all(label in text and 'past' in text.lower()
                                                      for text in descriptions), 'stale session metadata')
        page.check(not dates or dates[0] <= today, 'future session in archive')
        page.check(archive.url + '#past-sessions' in links, 'missing link back to past sessions')
        page.check(not any(urlsplit(url).path in ('/reserve', '/reserve.html') for url in links),
                   'booking link on an archived session')


def inline_icons(source, icons):
    """Keep path data in static markup and dialog templates in sync."""
    def replace(match):
        name = match[1]
        if name not in icons:
            raise ValueError(f'unknown icon: {name}')
        return f'<path data-icon="{name}" d="{icons[name]}"/>'

    return re.sub(r'<path data-icon="([^"]+)"(?: d="[^"]*")?\s*/>', replace, source)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--update', action='store_true',
                        help='refresh inline icons, JSON-LD, gallery labels and menu photo paths after all checks pass')
    args = parser.parse_args()
    paths = [p for p in ROOT.glob('*.html') if not p.name.startswith('yandex_')]
    paths.extend((ROOT / 'menus').glob('*.html'))
    paths.extend((ROOT / 'winyl-sessions').rglob('*.html'))
    pages = {page.url: page for page in map(Page, sorted(paths))}
    sitemap = {}
    for entry in ElementTree.parse(ROOT / 'sitemap.xml').getroot():
        url = entry.findtext('{*}loc')
        if url in sitemap:
            errors.append(f'sitemap.xml: duplicate URL {url}')
        sitemap[url] = {e.get('hreflang'): e.get('href') for e in entry.findall('{*}link')}
    missing_page = BASE + '404.html'
    if missing_page not in pages:
        errors.append('missing 404.html')
    expected = pages.keys() - {BASE + 'form-submitted.html', missing_page}
    if sitemap.keys() != expected:
        errors.append(f'sitemap.xml: unexpected or missing URLs: {sorted(sitemap.keys() ^ expected)}')

    menu = pages[BASE + 'menus/menu_en.html']
    for url, page in pages.items():
        page.check_navigation(pages, sitemap)
        if url == missing_page:
            page.check(page.noindex and not page.canonical, '404 must be noindex without a canonical URL')
            # The browser resolves relative paths against the original missing URL.
            for ref in page.refs:
                page.check(ref.startswith('/') or urlsplit(ref).scheme, f'relative resource on 404: {ref}')
        else:
            page.check(page.canonical == url, 'incorrect canonical URL')
            page.check(page.og_image, 'missing og:image')
        page.check(page.heading_levels.count(1) == 1, 'expected one h1')
        previous = 0
        for level in page.heading_levels:
            page.check(level <= previous + 1, f'skipped heading level before h{level}')
            previous = level
        page.check(BASE + 'assets/js/burger-menu.js' in page.scripts, 'missing shared navigation script')
        page.check(page.alternates == sitemap.get(url, {}), 'hreflang differs from sitemap')
        for lang, alt in page.alternates.items():
            page.check(alt in pages and pages[alt].alternates == page.alternates
                       and (lang == 'x-default' or pages[alt].language == lang), f'invalid alternate {lang}: {alt}')
        for ref in page.refs:
            target = urlsplit(urljoin(url, ref))
            if target.netloc != urlsplit(BASE).netloc:
                continue
            file = ROOT / target.path.lstrip('/')
            if file.is_dir():
                file = file / 'index.html'
            page.check(file.is_file(), f'missing resource {ref}')
            dest = pages.get(BASE + target.path.lstrip('/'))
            if target.fragment and dest:
                page.check(target.fragment in dest.ids, f'missing anchor {ref}')
        for obsolete in ('faq.js', 'structured-data.js'):
            page.check(BASE + 'assets/js/' + obsolete not in page.scripts, f'remove client-side {obsolete}')
        if page.path.parent == ROOT / 'menus':
            page.check(page.native_picker, 'missing native language picker')
            page.check(all(page.item_keys) and len(set(page.item_keys)) == len(page.items)
                       and page.item_keys == menu.item_keys, 'missing, duplicate or misaligned menu row keys')
            page.check(page.anchor_tabs == {'food-tab': '#food', 'beverage-tab': '#beverage'},
                       'food and beverage sections need native anchor links')
            for script in ('menu.js', 'lightbox.js'):
                page.check(BASE + 'assets/js/' + script in page.scripts, f'missing {script}')
            page.check(page.prices and page.prices == menu.prices, 'prices differ from English menu')
            page.check(page.items and len(page.items) == len(menu.items), 'incorrect menu item count')
            tasting = '/wine-tasting_ru.html' if page.language == 'ru' else '/wine-tasting.html'
            page.check(sum(a['href'] == tasting and 'book-btn' in a.get('class', '')
                           for a in page.links) == 2, 'expected tasting links in both tabs')

    gallery = pages[BASE + 'gallery.html']
    check_gallery(gallery, [p for p in pages.values() if p.path.parent == ROOT / 'menus'])
    photos = {key: url for url, _, key in gallery.photos}
    changes = {}
    sprite = ElementTree.parse(ROOT / 'assets/img/icons/chaduna-icons.svg')
    icons = {symbol.attrib['id']: symbol.find('{*}path').attrib['d']
             for symbol in sprite.findall('{*}symbol')}
    for page in pages.values():
        try:
            updated = inline_icons(render(page, pages, photos), icons)
        except (KeyError, IndexError, ValueError) as exc:
            page.check(False, f'cannot generate page data: {exc}')
            continue
        if page.source != updated:
            page.check(args.update, 'stale page data, run python3 scripts/check_site.py --update')
            changes[page.path] = updated
    for path in (ROOT / 'assets/js').glob('*.js'):
        source = path.read_text(encoding='utf-8')
        try:
            updated = inline_icons(source, icons)
        except ValueError as exc:
            errors.append(f'{path.name}: {exc}')
            continue
        if updated != source:
            if not args.update:
                errors.append(f'{path.name}: stale icons, run python3 scripts/check_site.py --update')
            changes[path] = updated
    check_winyl(pages, datetime.now(ZoneInfo('Asia/Tbilisi')).date())
    summaries = {name: (ROOT / name).read_text(encoding='utf-8') for name in ('llms.txt', 'llms-full.txt')}
    check_business(pages, summaries)
    summary = summaries['llms-full.txt']
    reviews = guest_reviews(summary)
    if not reviews or reviews != guest_reviews(summaries['llms.txt']):
        errors.append('Guest Reviews missing or inconsistent between llms.txt and llms-full.txt')
    categories = re.findall(r'<h2>(.*?) <span class="category-price">(\d+)</span>',
                            menu.path.read_text(encoding='utf-8'))
    menu.check(len(categories) == sum(kind == 'category-price' for kind, _, _ in menu.prices),
               'could not read category prices')
    for name, price in categories:
        menu.check(f'### {name} ({price} GEL)' in summary, f'check {name} price in llms-full.txt')
    summary_menu = summary.split('## Menu (Food & Drinks)')[-1].split('\n---')[0]
    for name in menu.items:
        menu.check(name in summary_menu, f'{name} missing in llms-full.txt menu')
    for kind, count, price in menu.prices:
        if kind == 'item-price' and count:
            name = menu.items[count - 1]
            amount = re.escape(price).replace('/', r'\s*/\s*')
            pattern = re.escape(name) + r'(?: \([^)]*\))?:? ' + amount + ' GEL'
            menu.check(re.search(pattern, summary_menu), f'check {name} price in llms-full.txt')
    if errors:
        sys.exit('\n'.join(errors))
    if args.update:
        for path, source in changes.items():
            path.write_text(source, encoding='utf-8')
        print(f'Updated {len(changes)} files.')
    print(f'OK: {len(pages)} HTML pages, {len(sitemap)} sitemap URLs, links, prices, reviews and inline JSON-LD.')


if __name__ == '__main__':
    main()
