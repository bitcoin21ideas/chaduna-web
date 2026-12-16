"""Render the site's JSON-LD and photo links locally from the published HTML."""

import json
import re
from html import escape
from urllib.parse import urlsplit

BASE = 'https://chaduna.com/'
SCHEMA = 'https://schema.org'
PHONE = '+995557629229'
WHATSAPP = 'https://wa.me/' + PHONE[1:]
TELEGRAM = 'https://t.me/chaduna_wine'
INSTAGRAM = 'https://www.instagram.com/cafechaduna'
ADDRESS = {
    '@type': 'PostalAddress', 'streetAddress': '18 Galaktion Tabidze Street',
    'addressLocality': 'Tbilisi', 'addressRegion': 'Tbilisi', 'postalCode': '0108', 'addressCountry': 'GE',
}
GEO = {'@type': 'GeoCoordinates', 'latitude': 41.6904705, 'longitude': 44.8013647}
DAYS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split()
CAFE_HOURS = [('Monday', '09:00', '15:00'), (DAYS[1:], '09:00', '23:00')]
HUB_HOURS = [(DAYS, '10:00', '20:00')]
MENU_LABELS = {
    'en': ('Home', 'Menu'), 'ru': ('Главная', 'Меню'), 'ka': ('მთავარი', 'მენიუ'),
    'de': ('Startseite', 'Menü'), 'tr': ('Ana sayfa', 'Menü'), 'fr': ('Accueil', 'Menu'),
    'es': ('Inicio', 'Menú'), 'it': ('Home', 'Menu'), 'zh': ('首页', '菜单'), 'ar': ('الرئيسية', 'القائمة'),
}
CAFE_FEATURES = {
    'en': ('Dine in', 'Take out', 'Wine by the glass'),
    'ru': ('В зале', 'Навынос', 'Вино по бокалам'),
    'ka': ('დარბაზში', 'წასაღებად', 'ღვინო ჭიქით'),
    'de': ('Vor Ort essen', 'Zum Mitnehmen', 'Wein im Glas'),
    'tr': ('İçeride yemek', 'Paket servis', 'Kadehle şarap'),
    'fr': ('Sur place', 'À emporter', 'Vin au verre'),
    'es': ('Comer aquí', 'Para llevar', 'Vino por copa'),
    'it': ('Da mangiare qui', 'Da asporto', 'Vino al bicchiere'),
    'zh': ('堂食', '外带', '杯装葡萄酒'),
    'ar': ('تناول الطعام في المطعم', 'الطلبات الخارجية', 'نبيذ بالكأس'),
}


def offer(price, **details):
    if not re.fullmatch(r'\d+(?:\.\d+)?', price):
        raise ValueError(f'invalid or missing price {price!r}')
    return {'@type': 'Offer', 'price': price, 'priceCurrency': 'GEL', **details}


def menu_data(page, photos):
    categories = {i: value for kind, i, value in page.prices if kind == 'category-price'}
    # Category prices precede the first item. Individual prices follow its name.
    individual = {i - 1: value for kind, i, value in page.prices if kind == 'item-price'}
    if len(page.item_photos) != len(page.items) or 0 not in page.sections:
        raise ValueError('check menu headings and item names')
    sections = []
    for i, name in enumerate(page.items):
        if i in page.sections:
            category = categories.get(i, '')
            heading = page.sections[i].removesuffix(category).strip()
            sections.append({'@type': 'MenuSection', 'name': heading, 'hasMenuItem': []})
        prices = individual.get(i, category).lstrip('+').split('/')
        variants = [part.strip() for part in name.split('/')]
        if len(prices) == 1:
            offers = offer(prices[0])
        elif len(prices) == len(variants):
            offers = [offer(price, name=variant) for price, variant in zip(prices, variants)]
        else:
            raise ValueError(f'price count differs from variants of {name}')
        item = {'@type': 'MenuItem', 'name': name, 'offers': offers}
        if page.item_descriptions[i]:
            item['description'] = page.item_descriptions[i]
        images = [photos[key] for key in page.item_photos[i]]
        if images:
            item['image'] = images[0] if len(images) == 1 else images
        sections[-1]['hasMenuItem'].append(item)

    notes = [p for p in page.fields['p'] if re.search(r'18\s*[%٪]|%\s*18', p)]
    if len(notes) != 2 or notes[0] != notes[1]:
        raise ValueError('expected identical VAT notes in both sections')
    return {'@type': 'Menu', 'inLanguage': page.language, 'description': notes[0], 'hasMenuSection': sections}


def business(kind, identity, name, url, description, hours):
    return {
        '@context': SCHEMA, '@type': kind, '@id': identity, 'name': name,
        'url': url, 'description': description, 'telephone': PHONE,
        'address': ADDRESS, 'geo': GEO, 'priceRange': '₾₾',
        'openingHoursSpecification': [
            {'@type': 'OpeningHoursSpecification', 'dayOfWeek': days, 'opens': start, 'closes': end}
            for days, start, end in hours
        ],
    }


def features(names):
    return [{'@type': 'LocationFeatureSpecification', 'name': name, 'value': True} for name in names]


def tasting_data(page):
    price = page.fields['price-tag'][0].split()[0]
    place = {'@type': 'Place', 'name': 'Chaduna', 'address': ADDRESS, 'geo': GEO}
    return {
        '@context': SCHEMA, '@type': 'Product', '@id': BASE + 'wine-tasting#product',
        'url': page.url, 'name': page.fields['h1'][0], 'description': page.descriptions[1],
        'image': page.og_image, 'brand': {'@type': 'Brand', 'name': 'Chaduna'},
        'keywords': ['wine tasting', 'Georgian wine', 'Qvevri', 'amber wine', 'natural wine'],
        'offers': offer(price, url=BASE + 'reserve.html', availableAtOrFrom=place),
    }


def cafe(page, pages, photos):
    russian = page.language == 'ru'
    home = pages[BASE + ('index_ru.html' if russian else '')]
    tasting = tasting_data(pages[BASE + ('wine-tasting_ru.html' if russian else 'wine-tasting.html')])
    description = page.descriptions[0] if page.items else home.descriptions[0]
    data = business('Restaurant', BASE.rstrip('/') + '#business', 'Chaduna', BASE, description, CAFE_HOURS)
    data.update({
        'alternateName': ['Cafe Chaduna', 'Chaduna Wine Bar', 'Chaduna Cafe & Wine Bar'],
        'acceptsReservations': True, 'paymentAccepted': ['Cash', 'Credit Card'], 'currenciesAccepted': 'GEL',
        'servesCuisine': ['International', 'Breakfast', 'Coffee', 'Wine'],
        'hasMap': 'https://maps.app.goo.gl/KVxcbbUx8NuiaHnXA',
        'sameAs': [INSTAGRAM, 'https://www.google.com/maps/place/Chaduna/@41.6906646,44.8008924,17z/data=!4m6!3m5!1s0x40440daa8cec339d:0x9d8e3e318703149c!8m2!3d41.6904705!4d44.8013647!16s%2Fg%2F11j3kfxyql',
                   TELEGRAM, WHATSAPP, 'https://yandex.com/maps/org/chaduna/20144441734/'],
        'image': [home.og_image, *photos.values()],
        'amenityFeature': features([*CAFE_FEATURES[page.language], 'Pet Friendly',
                                    'Laptop Friendly', 'Free Wi-Fi', 'Vegetarian Options', 'Wine Tasting Experience']),
        'knowsAbout': ['Georgian wine', 'international wine', 'Qvevri wine', 'syrniki', 'chizhi bizhi',
                       'breakfast', 'coffee', 'wine tasting', 'Georgian winemaking'],
        'potentialAction': [{
            '@type': 'ReserveAction', 'name': 'Reserve a Table',
            'target': {'@type': 'EntryPoint', 'urlTemplate': BASE + 'reserve.html',
                       'actionPlatform': [SCHEMA + '/DesktopWebPlatform', SCHEMA + '/MobileWebPlatform']},
            'result': {'@type': 'Reservation', 'name': 'Table reservation at Chaduna'},
        }],
        'contactPoint': [
            {'@type': 'ContactPoint', 'contactType': 'Reservations',
             'availableLanguage': ['English', 'Russian', 'Georgian'], **contact}
            for contact in [{'telephone': PHONE}, {'url': WHATSAPP, 'name': 'WhatsApp'},
                            {'url': TELEGRAM, 'name': 'Telegram'}, {'url': INSTAGRAM, 'name': 'Instagram DM'}]
        ],
        'hasOfferCatalog': {
            '@type': 'OfferCatalog', 'name': 'Experiences at Chaduna',
            'itemListElement': [offer(tasting['offers']['price'], name=tasting['name'],
                                      url=tasting['url'], description=tasting['description'])],
        },
    })
    if page.items:
        data['hasMenu'] = menu_data(page, photos)
    else:
        data['hasMenu'] = BASE + f'menus/menu_{page.language}.html'
    return data


def hub(page):
    data = business('LocalBusiness', BASE + 'hub#business', 'Chaduna Hub', page.url,
                    page.descriptions[0], HUB_HOURS)
    if len(page.fields['pass-label']) != 4 or len(page.fields['pass-price']) != 4:
        raise ValueError('missing pass name or price')
    if page.language == 'ru':
        amenities = ['Высокоскоростной Wi-Fi', 'Доступ в кафе', 'Гибкое рабочее пространство']
        terms = ['Полдня, 1 безалкогольный напиток', 'Весь день, 2 безалкогольных напитка',
                 'Неделя, 2 безалкогольных напитка в каждый день посещения',
                 'Месяц, 2 безалкогольных напитка в каждый день посещения']
        amenities.append('Скидка 20% в кафе Chaduna на всех тарифах')
    else:
        amenities = ['High-Speed Wi-Fi', 'Cafe Access', 'Flexible Workspace']
        terms = ['Half day with 1 non-alcoholic drink', 'Full day with 2 non-alcoholic drinks',
                 'Weekly pass with 2 non-alcoholic drinks each day you visit',
                 'Monthly pass with 2 non-alcoholic drinks each day you visit']
        amenities.append('20% off at Chaduna cafe with all passes')
    passes = zip(page.fields['pass-label'], page.fields['pass-price'], terms)
    data.update({
        'image': page.og_image, 'hasMap': 'https://maps.app.goo.gl/AWD9njmZdmJtQeVGA',
        'sameAs': ['https://www.instagram.com/chaduna.hub', 'https://maps.app.goo.gl/AWD9njmZdmJtQeVGA'],
        'amenityFeature': features(amenities),
        'knowsAbout': ['coworking', 'remote work', 'digital nomads', 'day pass workspace'],
        'makesOffer': [offer(price.split()[0], name=name, description=term) for name, price, term in passes],
    })
    return data


def breadcrumbs(page, kind):
    home, menu = MENU_LABELS[page.language]
    target = {'gallery': 'Gallery', 'reserve': 'Reserve a table'}.get(kind, menu)
    return {
        '@context': SCHEMA, '@type': 'BreadcrumbList', '@id': page.url + '#breadcrumb',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': home,
             'item': BASE + ('index_ru.html' if page.language == 'ru' else '')},
            {'@type': 'ListItem', 'position': 2, 'name': target, 'item': page.url},
        ],
    }


def faq(page):
    names, answers = page.fields['faq-question'], page.fields['faq-answer']
    if not page.faq_count or len(names) != page.faq_count or len(answers) != page.faq_count or not all(names + answers):
        raise ValueError('incomplete FAQ entries')
    return {
        '@context': SCHEMA, '@type': 'FAQPage',
        'mainEntity': [
            {'@type': 'Question', 'name': name, 'acceptedAnswer': {'@type': 'Answer', 'text': text}}
            for name, text in zip(names, answers)
        ],
    }


def schemas(page, pages, photos):
    if page.url.startswith(BASE + 'winyl-sessions/'):
        return
    kind = 'menu' if page.path.parent.name == 'menus' else page.path.stem.removesuffix('_ru')
    if kind == 'hub':
        yield hub(page)
    elif kind in ('index', 'menu', 'gallery', 'reserve', 'wine-tasting'):
        yield cafe(page, pages, photos)
    if kind in ('menu', 'gallery', 'reserve'):
        yield breadcrumbs(page, kind)
    if kind == 'wine-tasting':
        yield tasting_data(page)
    if kind in ('breakfast', 'laptop-friendly-cafe', 'wine-tasting'):
        yield faq(page)


def gallery_captions(menu):
    captions = {}
    for name, keys in zip(menu.items, menu.item_photos):
        for key in keys:
            label = menu.photo_names[key]
            captions[key] = name if label == name else f'{name} — {label}'
    return captions


def gallery_labels(menu):
    """Reuse the translated menu without loading another page in the browser."""
    headings = [menu.sections[index].removesuffix(price).strip()
                for kind, index, price in menu.prices if kind == 'category-price']
    actions = {urlsplit(a['href']).path.removesuffix('_ru.html').removesuffix('.html'): a['text']
               for a in menu.links if 'book-btn' in a.get('class', '').split()}
    nav = {a['data-nav']: a['text'] for a in menu.links if 'data-nav' in a}
    if not all(menu.controls.get(key) for key in ('burger-btn', 'burger-sidebar', 'burger-close', 'map', 'phone')):
        raise ValueError(f'missing accessible labels in {menu.path.name}')
    if not all(nav.get(key) for key in ('home', 'menu', 'gallery', 'reserve', 'wine-tasting',
                                        'hub', 'winyl-sessions', 'tbilisi-guide')):
        raise ValueError(f'missing navigation labels in {menu.path.name}')
    return {
        'captions': gallery_captions(menu),
        'headings': headings,
        'nav': nav,
        'controls': menu.controls,
        'reserve': actions['/reserve'],
        'tasting': actions['/wine-tasting'],
    }


# Only replace data generated by this script.
GENERATED = re.compile(r'    <script type="application/(?:ld\+json|json" id="gallery-labels)" data-generated>.*?</script>\n')


def render(page, pages, photos):
    objects = list(schemas(page, pages, photos))
    if not objects:
        return page.source
    blocks = []
    for obj in objects:
        # A literal </script> in a dish name or FAQ must never end the script element.
        data = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
        blocks.append(f'    <script type="application/ld+json" data-generated>{data}</script>\n')
    if page.url == BASE + 'gallery.html':
        labels = {p.language: gallery_labels(p) for p in pages.values() if p.items and p.language != 'en'}
        data = json.dumps(labels, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
        blocks.append(f'    <script type="application/json" id="gallery-labels" data-generated>{data}</script>\n')
    source = GENERATED.sub('', page.source)
    if source.count('</head>') != 1 or 'application/ld+json' in source:
        raise ValueError('check head and duplicate or unmarked JSON-LD')
    # The photo viewer and the structured menu use the same full-size gallery URLs.
    for tag, key in page.photo_links.items():
        path = escape(urlsplit(photos[key]).path, quote=True)
        clean = re.sub(r' data-photo="[^"]*"', '', tag)
        source = source.replace(tag, f'{clean[:-1]} data-photo="{path}">')
    return source.replace('</head>', ''.join(blocks) + '</head>')
