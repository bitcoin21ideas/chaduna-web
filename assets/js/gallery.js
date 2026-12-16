(() => {
    const params = new URLSearchParams(location.search);
    const translations = JSON.parse(document.getElementById('gallery-labels')?.textContent || '{}');
    const requested = params.get('lang');
    const lang = Object.prototype.hasOwnProperty.call(translations, requested) ? requested : 'en';
    const strings = translations[lang];
    const drinks = params.get('tab') === 'beverage';
    window.rememberMenu?.(lang, drinks);
    window.addEventListener('pageshow', event => {
        if (event.persisted) window.rememberMenu?.(lang, drinks);
    });
    const menu = document.querySelector('.menu-cta a[href="/menus/menu_en.html"]');
    menu.href = '/menus/menu_' + lang + '.html' + (drinks ? '?tab=beverage' : '');
    document.querySelector('[data-nav="menu"]').href = menu.href;
    const gallery = document.querySelector('[data-nav="gallery"]');
    if (requested === lang || drinks) gallery.search = '?lang=' + lang + (drinks ? '&tab=beverage' : '');

    if (lang === 'ru') {
        for (const link of document.querySelectorAll('a[href="/"]')) link.href = '/index_ru.html';
        for (const path of ['wine-tasting', 'hub', 'tbilisi-guide']) {
            for (const link of document.querySelectorAll('a[href="/' + path + '.html"]')) {
                link.href = '/' + path + '_ru.html';
            }
        }
    }

    // The menu supplies the rest of the labels at generation time.
    if (strings) {
        const labels = {
            ru: ['Фотогалерея', 'Посмотреть меню', 'Все блюда', 'Блюда Chaduna', 'Ассорти брускетт'],
            ka: ['ფოტოგალერეა', 'სრული მენიუ', 'ყველა კერძი', 'Chaduna-ს კერძები', 'ბრუსკეტების ასორტი'],
            de: ['Speisengalerie', 'Zur Speisekarte', 'Alle Gerichte', 'Gerichte von Chaduna', 'Bruschetta-Auswahl'],
            fr: ['Galerie des plats', 'Voir le menu', 'Tous les plats', 'Plats de Chaduna', 'Assortiment de bruschettas'],
            es: ['Galería de platos', 'Ver menú', 'Todos los platos', 'Platos de Chaduna', 'Selección de bruschettas'],
            it: ['Galleria dei piatti', 'Vedi il menu', 'Tutti i piatti', 'Piatti di Chaduna', 'Assortimento di bruschette'],
            tr: ['Yemek galerisi', 'Menüyü gör', 'Tüm yemekler', 'Chaduna yemekleri', 'Bruschetta çeşitleri'],
            ar: ['صور الأطباق', 'عرض القائمة', 'جميع الأطباق', 'أطباق تشادونا', 'تشكيلة البروشيتا'],
            zh: ['菜品图集', '查看菜单', '全部菜品', 'Chaduna 菜品精选', '意式烤面包拼盘']
        };
        const [title, viewMenu, all, selection, bruschettas] = labels[lang];
        Object.assign(strings.captions, { 'all-dishes': all, selection, bruschettas });
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.title = title + ' · Chaduna';
        document.querySelector('.gallery-page-title').textContent = title;
        document.querySelectorAll('main h2').forEach((heading, i) => {
            heading.textContent = strings.headings[i];
        });
        for (const link of document.querySelectorAll('[data-nav]')) {
            link.textContent = strings.nav[link.dataset.nav];
        }
        for (const name of ['burger-btn', 'burger-sidebar', 'burger-close']) {
            document.querySelector('.' + name).setAttribute('aria-label', strings.controls[name]);
        }
        document.querySelector('a[href^="tel:"]').setAttribute('aria-label', strings.controls.phone);
        document.querySelector('a[href^="https://www.google.com/maps"]').setAttribute('aria-label', strings.controls.map);
        document.querySelector('.header-left a').setAttribute('aria-label', strings.nav.home);
        document.querySelector('.menu-logo').alt = 'Chaduna — ' + strings.nav.home;
        menu.textContent = viewMenu;
        document.querySelector('.menu-cta a[href="/reserve.html"]').textContent = strings.reserve;
        document.querySelector('.menu-cta a[href^="/wine-tasting"]').textContent = strings.tasting;
    }

    const items = Array.from(document.querySelectorAll('.gallery-photo'), link => {
        const id = link.id || link.parentElement.id;
        const image = link.querySelector('img');
        const caption = strings?.captions[id] || image.alt;
        image.alt = caption;
        const name = link.parentElement.querySelector('.dish-name');
        if (name) name.textContent = caption;
        return { id, link, src: link.href, caption };
    });

    // Native lazy loading can fetch photos several screens away. Observe
    // the reserved space instead, and pause downloads during a direct visit.
    let viewing = false;
    const observer = document.documentElement.classList.contains('defer-gallery') && new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (isIntersecting && !viewing) {
                target.querySelector('img').loading = 'eager';
                observer.unobserve(target);
            }
        }
    }, { rootMargin: '120px 0px' });

    function loadNearby() {
        if (!observer || viewing) return;
        for (const { link, caption } of items) {
            const image = link.querySelector('img');
            if (image.loading !== 'lazy') continue;
            link.setAttribute('aria-label', caption);
            if (!link.closest('.gallery-intro')) image.fetchPriority = 'low';
            observer.observe(link);
        }
    }

    window.initPhotoViewer?.(items, {
        onOpen() {
            viewing = true;
            if (observer) observer.disconnect();
        },
        onClose() {
            viewing = false;
            loadNearby();
        }
    });
    loadNearby();
})();
