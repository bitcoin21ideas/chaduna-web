// Optional browser checks. Serve the local files in memory and block external requests.
const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const origin = 'https://chaduna.test';
let browser;

before(async () => {
    browser = await chromium.launch();
});
after(async () => browser?.close());

async function openPage(t, options = {}) {
    const page = await browser.newPage({
        baseURL: origin, viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...options
    });
    t.after(() => page.close());
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    t.after(() => assert.deepEqual(errors, []));
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
        const file = path.resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
        if (!file.startsWith(root + path.sep)) return route.abort();
        return route.fulfill({ path: file });
    });
    return page;
}

test('both landing pages keep the header stable and the sidebar usable while styles load', async t => {
    const page = await openPage(t);
    const geometry = () => page.evaluate(() => [
        document.querySelector('header').offsetHeight,
        document.querySelector('.logo').getBoundingClientRect().top
    ]);
    for (const url of ['/', '/index_ru.html']) {
        let release;
        const paused = new Promise(resolve => { release = resolve; });
        await page.route(url => url.pathname === '/assets/css/style.css', async route => {
            await paused;
            await route.fallback();
        }, { times: 1 });
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.locator('.header-left img').first().evaluate(icon => icon.decode());
        const initial = await geometry();
        try {
            await page.locator('.burger-btn').click();
            const close = page.locator('.burger-close');
            const backdrop = await page.locator('.burger-overlay').evaluate(el => getComputedStyle(el).backgroundColor);
            const visible = await close.evaluate(button => {
                // An inert header can still paint over the button despite passing pointer events through.
                const header = document.querySelector('header');
                const inert = header.inert;
                const { x, y, width, height } = button.getBoundingClientRect();
                header.inert = false;
                const top = document.elementFromPoint(x + width / 2, y + height / 2);
                header.inert = inert;
                return button.contains(top);
            });
            await close.click();
            assert.equal(await page.locator('.burger-btn').getAttribute('aria-expanded'), 'false');
            assert.ok(visible, 'the close icon must be above the header');
            assert.notEqual(backdrop, 'rgba(0, 0, 0, 0)');
        } finally {
            release();
        }
        await page.waitForLoadState('load');
        assert.deepEqual(initial, await geometry(), url);
    }
    const plain = await openPage(t, { javaScriptEnabled: false });
    await plain.goto('/index_ru.html');
    assert.ok(await plain.locator('.logo').evaluate(logo => logo.getBoundingClientRect().bottom < innerHeight));
});

async function missingPage(t, options) {
    const page = await openPage(t, options);
    const file = path.join(root, '404.html');
    assert.ok(fs.existsSync(file), 'missing 404.html');
    await page.route('**/old/links/missing*', route => route.fulfill({ path: file, status: 404 }));
    return page;
}

test('a nested 404 keeps the selected menu while its own language changes', async t => {
    const page = await missingPage(t);
    await page.goto('/menus/menu_ka.html?tab=beverage');
    const url = '/old/links/missing?ref=old#dish';
    const response = await page.goto(url);
    assert.equal(response.status(), 404);
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.ok(await page.locator('main img').evaluate(img => img.naturalWidth > 0));
    await page.locator('.lang-dropbtn').click();
    assert.equal(page.url(), origin + url);
    assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
    assert.match(await page.title(), /Страница не найдена/);
    await page.locator('.burger-btn').click();
    const menu = '/menus/menu_ka.html?tab=beverage';
    const sidebarMenu = page.locator('#burgerSidebar').getByRole('link', { name: 'меню', exact: true });
    assert.ok(await page.locator('main').evaluate(el => el.inert));
    assert.equal(await sidebarMenu.evaluate(a => a.href), origin + menu);
    await page.keyboard.press('Escape');
    assert.deepEqual(await page.locator('main a').evaluateAll(links => links.map(a => a.pathname + a.search)),
        [menu, '/index_ru.html', '/reserve.html']);
    await page.locator('.lang-dropbtn').click();
    await page.locator('main .book-btn').click();
    assert.equal(page.url(), origin + menu);
    await page.waitForLoadState('domcontentloaded');
    assert.ok(await page.locator('#beverage').isVisible());
    await page.goto('/menus/menu_ru.html');
    await page.goto('/old/links/missing');
    assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
});

test('a nested 404 still switches language without offering a broken sidebar', async t => {
    const page = await missingPage(t);
    await page.route(url => url.pathname === '/assets/js/burger-menu.js', route => route.abort());
    await page.goto('/old/links/missing');
    assert.ok(await page.locator('.burger-btn').isHidden());
    await page.getByRole('button', { name: 'Switch to Russian' }).click();
    assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
    await page.locator('main .book-btn').click();
    assert.equal(page.url(), origin + '/menus/menu_ru.html');
});

test('a 404 works without JavaScript or access to storage', async t => {
    const plain = await missingPage(t, { javaScriptEnabled: false });
    await plain.goto('/old/links/missing');
    assert.deepEqual(await plain.locator('main a').evaluateAll(links => links.map(a => a.pathname)),
        ['/menus/menu_en.html', '/', '/reserve.html']);
    await plain.locator('main .book-btn').click();
    assert.equal(plain.url(), origin + '/menus/menu_en.html');

    const page = await missingPage(t);
    await page.addInitScript(() => {
        Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('Unavailable'); } });
    });
    await page.goto('/old/links/missing');
    await page.locator('.lang-dropbtn').click();
    await page.locator('main .book-btn').click();
    assert.equal(page.url(), origin + '/menus/menu_ru.html');
});

test('reverse tabbing keeps the focused link below the sticky header', async t => {
    const page = await openPage(t, { viewport: { width: 568, height: 320 } });
    for (const path of ['/', '/index_ru.html', '/tbilisi-guide.html', '/tbilisi-guide_ru.html']) {
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        await page.locator('footer a').focus();
        const links = page.locator('main a');
        for (let i = await links.count() - 1; i >= 0; i--) {
            await page.keyboard.press('Shift+Tab');
            const visible = await links.nth(i).evaluate(a => {
                const rect = a.getBoundingClientRect();
                return a === document.activeElement && rect.top >= document.querySelector('header').getBoundingClientRect().bottom;
            });
            assert.ok(visible, path + ' link ' + i);
        }
    }
});

test('home links have one accessible name without JavaScript', async t => {
    const page = await openPage(t, { javaScriptEnabled: false });
    for (const [url, name] of [
        ['/breakfast_ru.html', 'Главная'], ['/wine-tasting_ru.html', 'Главная'],
        ['/menus/menu_ru.html', 'Главная'], ['/menus/menu_ar.html', 'الرئيسية'],
        ['/gallery.html', 'Home'], ['/hub.html', 'Home'], ['/winyl-sessions/', 'Home']
    ]) {
        await page.goto(url);
        assert.equal(await page.locator('header').getByRole('link', { name, exact: true }).count(), 1, url);
    }
});

test('accessible names identify the home destination and both quesadilla variants', async t => {
    const page = await openPage(t);
    for (const path of ['/breakfast_ru.html', '/wine-tasting_ru.html', '/gallery.html?lang=ru', '/menus/menu_ru.html']) {
        await page.goto(path);
        const home = path.startsWith('/gallery') ? 'главная' : 'Главная';
        assert.equal(await page.locator('header').getByRole('link', { name: home, exact: true }).count(), 1, path);
        assert.ok(await page.getByRole('link', { name: /Chaduna.*главная/i }).count(), path);
    }
    for (const name of ['Куриная', 'Овощная']) {
        const variant = page.getByRole('link', { name: new RegExp('Кесадилья.*' + name, 'i') });
        assert.equal(await variant.innerText(), name);
    }
});

test('links inside surrounding text are underlined before hover', async t => {
    const page = await openPage(t);
    for (const path of ['/reserve.html', '/form-submitted.html']) {
        await page.goto(path);
        const links = page.locator('.burger-powered a, main p a');
        assert.equal(await links.count(), path === '/reserve.html' ? 2 : 4);
        assert.ok(await links.evaluateAll(all => all.every(a => getComputedStyle(a).textDecorationLine.includes('underline'))));
    }
});

test('a detour through the hub keeps Georgian drinks, but a direct dish URL wins', async t => {
    const page = await openPage(t);
    await page.goto('/menus/menu_ka.html');
    await page.locator('#beverage-tab').click();
    await page.locator('.burger-btn').click();
    await page.locator('[data-nav="hub"]').click();
    await page.locator('.nav-links a[href*="menus/"]').click();
    assert.equal(page.url(), origin + '/menus/menu_ka.html?tab=beverage');
    await page.goto('/menus/menu_ru.html?tab=beverage#cannelloni');
    await page.locator('dialog[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.reload();
    assert.ok(await page.locator('#food').isVisible());
    assert.ok(await page.locator('#beverage').isHidden());
});

test('switching languages preserves the location of a dish and a drink without a photo', async t => {
    const page = await openPage(t);
    for (const [query, item] of [
        ['', page.locator('.menu-item a[href$="#potato-with-bacon"]')],
        ['?tab=beverage', page.locator('#beverage .item-name').filter({ hasText: /^(Iced Tea|Айс-ти)$/ })]
    ]) {
        await page.goto('/menus/menu_en.html' + query);
        const top = () => item.evaluate(element => element.getBoundingClientRect().top);
        await page.evaluate(() => document.fonts.ready);
        await item.evaluate(element => element.scrollIntoView({ block: 'center' }));
        const start = await top();
        await page.locator('summary.lang-dropbtn').click();
        await page.locator('a[hreflang="ru"]').click();
        await page.waitForURL('/menus/menu_ru.html' + query);
        await page.evaluate(() => document.fonts.ready);
        const end = await top();
        assert.ok(Math.abs(end - start) < 2, 'row moved from ' + start + ' to ' + end);
    }
});

test('blocked analytics and session storage leave links and calendar downloads usable', async t => {
    const page = await openPage(t);
    await page.addInitScript(() => {
        Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('Unavailable'); } });
    });
    await page.goto('/breakfast_ru.html');
    await page.locator('.book-btn[href*="gallery"]').click();
    await page.waitForURL('/gallery.html?lang=ru', { waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
    await page.goto('/laptop-friendly-cafe_ru.html');
    await page.locator('.book-btn').first().click();
    assert.equal(page.url(), origin + '/hub_ru.html');
    await page.goto('/form-submitted.html?date=2026-12-20&time=14%3A30');
    await page.evaluate(() => {
        window.umami = { track() { throw new Error('Blocked'); } };
    });
    const download = page.waitForEvent('download');
    await page.locator('#add-to-calendar-btn').click();
    assert.equal((await download).suggestedFilename(), 'chaduna-booking-2026-12-20.ics');
});
