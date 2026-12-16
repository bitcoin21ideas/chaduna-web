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

test('navigation and contacts render without icon requests', async t => {
    const page = await openPage(t, { reducedMotion: 'reduce' });
    const requests = [];
    page.on('request', request => {
        if (request.url().includes('/assets/img/icons/')) requests.push(request.url());
    });
    for (const url of ['/index_ru.html', '/menus/menu_en.html', '/winyl-sessions/']) {
        await page.goto(url);
        await page.locator('.burger-btn').click();
        const icons = page.locator('.burger-social-icons svg');
        assert.equal(await icons.count(), 5);
        assert.ok(await icons.evaluateAll(nodes => nodes.every(svg => svg.getBBox().width > 0)), url);
    }
    assert.deepEqual(requests, []);
});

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
        assert.ok(await page.locator('.header-left svg').evaluate(icon => icon.getBBox().width > 0));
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

async function dinnerPage(t) {
    const page = await openPage(t, { reducedMotion: 'reduce', isMobile: true, hasTouch: true });
    await page.clock.install({ time: new Date('2026-12-20T12:00:00+04:00') });
    return page;
}

test('New Year dinner opens once across home languages and stays available by request', async t => {
    const page = await dinnerPage(t);
    await page.goto('/');
    const banner = page.getByRole('button', { name: /new year’s eve dinner/ });
    assert.match(await banner.innerText(), /31 dec · 5 courses · 250\s*₾\s+start at 21:00 · vinyl selection$/);
    assert.equal(await banner.locator('svg').count(), 0);
    const offer = page.getByRole('dialog');
    await page.clock.fastForward(1500);
    assert.ok(await offer.isHidden());
    await page.clock.fastForward(1500);
    assert.ok(await offer.isVisible());
    assert.match(await offer.innerText(), /250\s*₾ per person/);
    assert.equal(await offer.getByRole('listitem').count(), 5);
    await page.keyboard.press('Escape');
    assert.ok(await offer.isHidden());

    await page.goto('/index_ru.html');
    await page.clock.fastForward(4000);
    assert.ok(await offer.isHidden());
    const invite = page.getByRole('button', { name: /новогодний ужин/i });
    assert.match(await invite.innerText(), /31 декабря · 5 блюд · 250\s*₾\s+начало в 21:00 · музыка с винила$/);
    await invite.click();
    assert.match(await offer.innerText(), /250\s*₾ с человека/);
    assert.match(await offer.innerText(), /special event/);
    await offer.getByRole('button', { name: 'закрыть' }).click();
    assert.ok(await invite.evaluate(el => el === document.activeElement));

    await page.goto('/#new-year');
    assert.ok(await offer.isVisible());
    await offer.getByRole('link', { name: /book/i }).click();
    await page.waitForURL('/reserve.html#booking-form');
    const form = page.locator('#booking-form iframe');
    assert.equal(await form.count(), 1);
    assert.ok(await form.evaluate(frame => {
        const top = frame.getBoundingClientRect().top;
        return top >= document.querySelector('header').getBoundingClientRect().bottom && top < innerHeight / 2;
    }));
});

test('New Year menu shows the course count and keeps per-person pricing in the dialog', async t => {
    const page = await dinnerPage(t);
    await page.goto('/menus/menu_en.html');
    await page.clock.fastForward(4000);
    const invite = page.getByRole('button', { name: /new year/ });
    assert.ok(await invite.isVisible());
    assert.match(await invite.innerText(), /31 dec · 5 courses · 250\s*₾\s+start at 21:00 · vinyl selection$/);
    assert.equal(await invite.locator('svg').count(), 0);
    await invite.click();
    assert.match(await page.getByRole('dialog').innerText(), /250\s*₾ per person/);
});

test('New Year dishes stay in English with localized details in every menu', async t => {
    const page = await dinnerPage(t);
    for (const lang of ['en', 'ru', 'ka', 'de', 'es', 'fr', 'it', 'tr', 'zh', 'ar']) {
        await page.goto('/menus/menu_' + lang + '.html');
        const invitation = page.getByRole('button', { name: /250/ });
        const schedule = (await invitation.innerText()).split('\n').at(-1);
        assert.match(schedule, /21:00.*·.*\S/, lang);
        await invitation.click();
        const dialog = page.getByRole('dialog');
        assert.doesNotMatch(await dialog.innerText(), /\p{Lu}/u, lang);
        const dishes = await dialog.getByRole('listitem').allInnerTexts();
        assert.ok((await dialog.innerText()).includes(schedule), lang);
        const wine = await dialog.locator('ul + p:has(+ a)').allInnerTexts();
        assert.equal(wine.length, 1, lang);
        assert.ok(wine[0].trim() && !(await invitation.innerText()).includes(wine[0]), lang);
        if (lang === 'en') assert.equal(wine[0], 'a bottle of sparkling wine for each table');
        if (lang === 'ru') assert.equal(wine[0], 'каждому столику – бутылка игристого');
        assert.deepEqual(dishes, [
            'salmon caviar platter', 'dressed herring salad', 'glazed carrots with beet chips and celery',
            'braised beef cheeks with brussels sprouts', '‘prosecco’ panna cotta with pistachio'
        ], lang);
    }
});

test('New Year dinner leaves the menu and booking form accessible until requested', async t => {
    const page = await dinnerPage(t);
    for (const path of ['/menus/menu_ka.html', '/reserve.html']) {
        await page.goto(path);
        await page.clock.fastForward(4000);
        const offer = page.getByRole('dialog');
        assert.ok(await offer.isHidden());
        await page.getByRole('button', { name: /250/ }).click();
        assert.match(await offer.innerText(), /salmon caviar/);
        assert.match(await offer.innerText(), path.includes('menu_ka') ? /საახალწლო ვახშამი/ : /vinyl selection/);
        await offer.getByRole('link').click();
        await page.waitForURL('/reserve.html#booking-form');
        assert.ok(await offer.isHidden());
    }
});

test('New Year dinner respects the open sidebar and remains usable without storage', async t => {
    const page = await dinnerPage(t);
    await page.goto('/');
    await page.locator('.burger-btn').click();
    await page.clock.fastForward(3000);
    assert.ok(await page.getByRole('dialog').isHidden());
    await page.keyboard.press('Escape');
    await page.reload();
    await page.clock.fastForward(3000);
    assert.ok(await page.getByRole('dialog').isVisible());

    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { get() { throw new Error('Unavailable'); } });
    });
    await page.goto('/index_ru.html');
    await page.clock.fastForward(3000);
    assert.ok(await page.getByRole('dialog').isHidden());
    await page.getByRole('button', { name: /новогодний ужин/i }).click();
    await page.mouse.click(10, 10);
    assert.ok(await page.getByRole('dialog').isHidden());
});

test('New Year dinner expires at midnight in Tbilisi even with the page open', async t => {
    const page = await dinnerPage(t);
    await page.clock.setFixedTime(new Date('2026-12-31T19:59:50Z'));
    await page.goto('/#new-year');
    assert.ok(await page.getByRole('dialog').isVisible());
    await page.clock.setFixedTime(new Date('2026-12-31T20:00:00Z'));
    await page.clock.fastForward(11000);
    assert.ok(await page.getByRole('dialog').isHidden());
    assert.ok(await page.getByRole('button', { name: /250/ }).isHidden());
    await page.reload();
    await page.clock.fastForward(4000);
    assert.ok(await page.getByRole('dialog').isHidden());
    assert.ok(await page.getByRole('button', { name: /250/ }).isHidden());
});

test('New Year invitation and all five contact icons fit on the first mobile screen', async t => {
    const page = await dinnerPage(t);
    for (const url of ['/', '/index_ru.html']) {
        await page.goto(url);
        const invite = page.getByRole('button', { name: /250/ });
        assert.ok(await invite.isVisible());
        await page.setViewportSize({ width: 320, height: 480 });
        await invite.click();
        await page.evaluate(() => document.fonts.ready);
        const offer = page.getByRole('dialog');
        assert.ok(await offer.evaluate(panel => panel.scrollHeight <= panel.clientHeight &&
            getComputedStyle(panel).borderRadius === '0px'), url + ' dinner panel should fit the screen');
        for (const [width, height] of [[390, 844], [393, 852], [430, 932]]) {
            await page.setViewportSize({ width, height });
            assert.ok(await offer.evaluate(panel => {
                const top = panel.getBoundingClientRect().top;
                const tagline = document.querySelector('main .description');
                const invitation = document.querySelector('.new-year-invite');
                return top >= tagline.getBoundingClientRect().bottom &&
                    top <= invitation.getBoundingClientRect().top && panel.scrollHeight <= panel.clientHeight;
            }), url + ' dinner should cover the invitation but leave the tagline visible at ' + width);
        }
        await page.keyboard.press('Escape');
        // Include the shorter viewports left by mobile browser controls.
        for (const [width, height] of [
            [320, 480], [320, 568], [360, 530], [360, 640], [360, 800], [375, 548], [375, 667], [375, 812],
            [390, 664], [390, 844], [393, 852], [412, 915], [414, 736], [414, 896], [428, 926], [430, 932]
        ]) {
            await page.setViewportSize({ width, height });
            assert.ok(await invite.evaluate(button => {
                const details = button.querySelector('small');
                return details.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(details).lineHeight));
            }), url + ' wrapped invitation at ' + width);
            const icons = await page.locator('.icons-container svg').evaluateAll(nodes =>
                nodes.map(svg => svg.getBoundingClientRect().toJSON()));
            assert.equal(icons.length, 5);
            for (const rect of icons) {
                assert.ok(rect.width >= 40 && rect.left >= 0 && rect.right <= width &&
                    rect.top >= 48 && rect.bottom <= height - 8,
                    url + ' ' + width + '×' + height + ' ' + JSON.stringify(rect));
            }
        }
    }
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
