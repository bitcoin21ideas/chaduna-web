// Shared sidebar. The inline buttons call openBurgerMenu and closeBurgerMenu.
const burgerButton = document.querySelector('.burger-btn');
const sidebar = document.getElementById('burgerSidebar');
const burgerOverlay = document.getElementById('burgerOverlay');
const sidebarLinks = sidebar.querySelectorAll('button, a[href]');
const background = document.querySelectorAll('body > header, body > main, body > footer');

burgerButton.setAttribute('aria-controls', sidebar.id);
burgerButton.setAttribute('aria-expanded', 'false');
sidebar.inert = true;

function openBurgerMenu() {
    sidebar.inert = false;
    sidebar.classList.add('is-open');
    burgerOverlay.classList.add('is-open');
    burgerButton.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('sidebar-open');
    sidebar.scrollTop = 0;
    sidebarLinks[0].focus({ preventScroll: true });
    for (const element of background) element.inert = true;
}

function closeBurgerMenu() {
    sidebar.classList.remove('is-open');
    burgerOverlay.classList.remove('is-open');
    burgerButton.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('sidebar-open');
    for (const element of background) element.inert = false;
    sidebar.inert = true;
    burgerButton.focus({ preventScroll: true });
}

window.addEventListener('pageshow', event => {
    if (event.persisted && sidebar.classList.contains('is-open')) closeBurgerMenu();
});

// Clicking blank panel space can move focus to the document body.
document.addEventListener('keydown', event => {
    if (!sidebar.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        closeBurgerMenu();
    } else if (event.key === 'Tab') {
        const first = sidebarLinks[0];
        const last = sidebarLinks[sidebarLinks.length - 1];
        const boundary = event.shiftKey ? first : last;
        if (event.target === boundary || !sidebar.contains(event.target)) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
        }
    }
});

const currentPath = location.pathname.replace(/\/index\.html$/, '/');
for (const link of sidebar.querySelectorAll('[data-nav]')) {
    if (link.pathname === currentPath) link.setAttribute('aria-current', 'page');
    else if (link.dataset.nav === document.body.dataset.page) link.setAttribute('aria-current', 'true');
}

// Keep the menu choice in this tab only. Direct menu and gallery URLs always win.
const menuKey = 'chaduna.menu';
function rememberMenu(lang, drinks) {
    try {
        sessionStorage.setItem(menuKey, lang + (drinks ? ':beverage' : ''));
    } catch {
        // Private browsing can disable storage. The links still work.
    }
}

function menuChoice() {
    let saved;
    try {
        saved = sessionStorage.getItem(menuKey);
    } catch {
        return null;
    }
    const match = /^(en|ru|ka|tr|es|it|fr|de|zh|ar)(:beverage)?$/.exec(saved);
    return match && { lang: match[1], drinks: !!match[2] };
}

// Menu and gallery scripts manage their own links, including direct dish links.
if (!['menu', 'gallery'].includes(document.body.dataset.page)) {
    const links = document.querySelectorAll('a[href*="menus/menu_"], a[href*="gallery.html"]');
    function updateMenuLinks() {
        const saved = menuChoice();
        const lang = saved?.lang || document.documentElement.lang;
        if (!saved && lang === 'en') return;
        // Some Russian pages link to the gallery without a language parameter.
        if (!saved) rememberMenu(lang, false);
        const tab = saved?.drinks ? 'tab=beverage' : '';
        for (const link of links) {
            if (link.origin !== location.origin || link.hash || link.hreflang) continue;
            if (link.pathname === '/gallery.html') {
                link.search = '?lang=' + lang + (tab ? '&' + tab : '');
            } else {
                link.pathname = '/menus/menu_' + lang + '.html';
                link.search = tab;
            }
        }
    }
    updateMenuLinks();
    window.addEventListener('pageshow', event => {
        if (event.persisted) updateMenuLinks();
    });
    document.querySelector('a.lang-dropbtn[hreflang]')?.addEventListener('click', event => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        rememberMenu(event.currentTarget.hreflang, menuChoice()?.drinks);
    });
}

// Analytics must never interrupt navigation or the calendar download.
async function trackSiteEvent(name) {
    try {
        if (typeof window.umami?.track === 'function') await window.umami.track(name);
    } catch {
        // The analytics script or its network request may be blocked.
    }
}

document.addEventListener('click', event => {
    const link = event.target.closest?.('a[data-track]');
    if (link) trackSiteEvent(link.dataset.track);
});
