"""Regression cases for menu, gallery, pass and FAQ data."""

import unittest

from check_site import Page, ROOT, inline_icons
from structured_data import BASE, gallery_captions, hub, menu_data, render


class InlineIconTests(unittest.TestCase):
    def test_refresh_only_named_paths(self):
        source = '<svg><path data-icon="house" d="M1 1"/><path d="M1 1"/></svg>'
        updated = inline_icons(source, {'house': 'M2 2'})
        self.assertEqual(updated, '<svg><path data-icon="house" d="M2 2"/><path d="M1 1"/></svg>')
        self.assertEqual(inline_icons(updated, {'house': 'M2 2'}), updated)

    def test_missing_icon_stops_generation(self):
        with self.assertRaisesRegex(ValueError, 'unknown icon: missing'):
            inline_icons('<path data-icon="missing"/>', {})


class MenuTests(unittest.TestCase):
    def setUp(self):
        self.photos = {'chicken': BASE + 'chicken.webp', 'veggie': BASE + 'veggie.webp'}
        self.content = """
        <html lang="en"><head></head><body>
        <h2>Breakfast <span class="category-price">25</span></h2>
        <div class="menu-item">
          <div class="item-name">Quesadilla</div>
          <a href="/gallery.html#chicken">Chicken</a>
          <a href="/gallery.html#veggie">Veggie</a>
        </div>
        <div class="menu-item">
          <div class="item-name">Add Bacon</div><div class="item-price">+3</div>
        </div>
        <p>18% VAT</p>
        <h2>Drinks</h2>
        <div class="menu-item">
          <div class="item-name">Espresso / Double</div><div class="item-price">6 / 8</div>
        </div>
        <p>18% VAT</p></body></html>"""

    def parse(self, content):
        return menu_data(Page(ROOT / 'menus/menu_en.html', content), self.photos)

    def test_prices_and_photos(self):
        food, drinks = self.parse(self.content)['hasMenuSection']
        dish, extra = food['hasMenuItem']
        self.assertEqual(food['name'], 'Breakfast')
        self.assertEqual(dish['image'], [self.photos['chicken'], self.photos['veggie']])
        self.assertEqual(dish['offers'], {'@type': 'Offer', 'price': '25', 'priceCurrency': 'GEL'})
        self.assertEqual(extra['offers']['price'], '3')
        options = drinks['hasMenuItem'][0]['offers']
        self.assertEqual([(o['name'], o['price']) for o in options], [('Espresso', '6'), ('Double', '8')])

    def test_missing_drink_price_does_not_inherit_breakfast_price(self):
        with self.assertRaisesRegex(ValueError, 'price'):
            self.parse(self.content.replace('6 / 8', ''))

    def test_descriptions_skip_rows_without_one(self):
        html = self.content.replace('<a href="/gallery.html#chicken">',
                                    '<div class="item-description"><a href="/gallery.html#chicken">')
        html = html.replace('Chicken</a>', 'Chicken</a> <em>(Chicken &amp; tomato)</em> or')
        html = html.replace('Veggie</a>', 'Veggie</a> (Carrot)</div>')
        html = html.replace('<p>18% VAT</p></body>', """
          <div class="menu-item">
            <div class="item-name">Alternative Milk</div>
            <div class="item-description">Oat, coconut</div><div class="item-price">+3</div>
          </div><p>18% VAT</p></body>""")
        food, drinks = self.parse(html)['hasMenuSection']
        dish, bacon = food['hasMenuItem']
        espresso, milk = drinks['hasMenuItem']
        self.assertEqual(dish['description'], 'Chicken (Chicken & tomato) or Veggie (Carrot)')
        self.assertNotIn('description', bacon)
        self.assertNotIn('description', espresso)
        self.assertEqual(milk['description'], 'Oat, coconut')

    def test_distinct_gallery_names_for_variants(self):
        page = Page(ROOT / 'menus/menu_en.html', self.content)
        self.assertEqual(gallery_captions(page), {
            'chicken': 'Quesadilla — Chicken', 'veggie': 'Quesadilla — Veggie',
        })

    def test_mismatched_variants(self):
        with self.assertRaisesRegex(ValueError, 'variants'):
            self.parse(self.content.replace('6 / 8', '6 / 8 / 12'))

    def test_localized_vat(self):
        for rate in ('%18', '18٪'):
            with self.subTest(rate=rate):
                menu = self.parse(self.content.replace('18%', rate))
                self.assertEqual(menu['description'], rate + ' VAT')


class HubTests(unittest.TestCase):
    def test_all_passes_have_matching_prices(self):
        for file in ('hub.html', 'hub_ru.html'):
            with self.subTest(file=file):
                page = Page(ROOT / file)
                offers = hub(page)['makesOffer']
                self.assertEqual([item['price'] for item in offers], ['15', '30', '100', '300'])
                self.assertEqual([item['name'] for item in offers], page.fields['pass-label'])

    def test_missing_pass_price(self):
        page = Page(ROOT / 'hub.html')
        page.fields['pass-price'].pop()
        with self.assertRaisesRegex(ValueError, 'missing pass'):
            hub(page)


class FAQTests(unittest.TestCase):
    def setUp(self):
        self.path = ROOT / 'breakfast.html'
        self.content = """
        <html><head></head><body>
        <!-- <details class="faq-item">old schedule</details> -->
        <details class="faq-item">
          <summary><span class="faq-question">What is <em>included</em>?</span></summary>
          <div class="faq-answer"><p>Tea &amp; coffee. &lt;/script&gt;</p></div>
        </details></body></html>"""

    def test_static_text_and_safe_idempotent_update(self):
        result = render(Page(self.path, self.content), {}, {})
        self.assertEqual(result.count('</script>'), 1)
        updated = Page(self.path, result)
        schema, = updated.schemas
        question, = schema['mainEntity']
        self.assertEqual(question['name'], 'What is included?')
        self.assertEqual(question['acceptedAnswer']['text'], 'Tea & coffee. </script>')
        self.assertEqual(render(updated, {}, {}), result)

    def test_blank_answer(self):
        page = Page(self.path, self.content.replace('Tea &amp; coffee. &lt;/script&gt;', '   '))
        with self.assertRaisesRegex(ValueError, 'incomplete FAQ'):
            render(page, {}, {})


if __name__ == '__main__':
    unittest.main()
