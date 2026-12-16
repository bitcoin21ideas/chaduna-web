// Change the error page in place, keeping the missing URL and the guest's menu choice.
(() => {
    const toggle = document.querySelector('.lang-dropbtn');
    const text = Array.from(document.querySelectorAll('[data-ru]'), el => [el, el.textContent]);
    const labels = Array.from(document.querySelectorAll('[data-ru-label]'), el => [el, el.getAttribute('aria-label')]);
    const links = Array.from(document.querySelectorAll('[data-ru-href]'), el => [el, el.getAttribute('href')]);

    function showLanguage(lang) {
        const russian = lang === 'ru';
        document.documentElement.lang = lang;
        for (const [el, english] of text) el.textContent = russian ? el.dataset.ru : english;
        for (const [el, english] of labels) el.setAttribute('aria-label', russian ? el.dataset.ruLabel : english);
        for (const [link, english] of links) link.href = russian ? link.dataset.ruHref : english;

        // The shared sidebar already restores a saved menu, including the drinks tab.
        if (!window.menuChoice?.()) {
            for (const link of document.querySelectorAll('a[href*="/menus/menu_"]')) {
                link.href = '/menus/menu_' + lang + '.html';
            }
            document.querySelector('[data-nav="gallery"]').href = russian ? '/gallery.html?lang=ru' : '/gallery.html';
        }
    }

    const requested = new URLSearchParams(location.search).get('lang');
    const initial = requested === 'ru' || requested === 'en' ? requested : window.menuChoice?.()?.lang;
    showLanguage(initial === 'ru' ? 'ru' : 'en');
    toggle.addEventListener('click', () => showLanguage(document.documentElement.lang === 'ru' ? 'en' : 'ru'));
    document.querySelector('.header-right').hidden = false;
})();
