const dropdown = document.querySelector('.lang-dropdown');
const languageButton = dropdown.querySelector('.lang-dropbtn');
const languages = dropdown.querySelectorAll('a');

dropdown.addEventListener('toggle', () => {
    if (dropdown.open) document.getElementById('langDropdown').scrollTop = 0;
});

function closeOutside(event) {
    if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false;
}
document.addEventListener('click', closeOutside);
document.addEventListener('focusin', closeOutside);
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dropdown.open) {
        dropdown.open = false;
        languageButton.focus();
    }
});

const tabs = Array.from(document.querySelectorAll('.tab'));
const tabList = document.querySelector('.tabs');
const header = document.querySelector('.menu-header');
const galleryLink = document.querySelector('[data-nav="gallery"]');
const menuLink = document.querySelector('[data-nav="menu"]');

function showTab(name) {
    for (const tab of tabs) {
        const id = tab.getAttribute('aria-controls');
        const selected = id === name;
        tab.classList.toggle('active', selected);
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        document.getElementById(id).classList.toggle('active', selected);
    }

    const galleryUrl = new URL(galleryLink.href);
    if (name === 'beverage') galleryUrl.searchParams.set('tab', name);
    else galleryUrl.searchParams.delete('tab');
    galleryLink.href = galleryUrl;

    // Carry only the selected tab across languages, not other URL parameters.
    const drinks = name === 'beverage';
    window.rememberMenu?.(document.documentElement.lang, drinks);
    menuLink.search = drinks ? '?tab=beverage' : '';
    for (const link of languages) {
        link.search = menuLink.search;
    }
}

function selectTab(tab) {
    if (tab.classList.contains('active')) return;
    const name = tab.getAttribute('aria-controls');
    const pinned = tabList.getBoundingClientRect().top <= header.getBoundingClientRect().bottom + 1;
    showTab(name);
    const url = new URL(window.location.href);
    if (url.hash === '#food' || url.hash === '#beverage') url.hash = '';
    if (name === 'food') url.searchParams.delete('tab');
    else url.searchParams.set('tab', name);
    history.replaceState(history.state, '', url);

    // Once the tabs are pinned, start the new list just below them.
    if (pinned) {
        const panel = document.getElementById(name);
        window.scrollBy(0, panel.getBoundingClientRect().top - tabList.getBoundingClientRect().bottom - 16);
    }
}

for (const tab of tabs) {
    const panel = document.getElementById(tab.hash.slice(1));
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        selectTab(tab);
    });
}

tabList.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const next = document.documentElement.dir === 'rtl' ? -1 : 1;
    let target;
    switch (event.key) {
        case ' ': target = index; break;
        case 'Home': target = 0; break;
        case 'End': target = tabs.length - 1; break;
        case 'ArrowRight': target = (index + next + tabs.length) % tabs.length; break;
        case 'ArrowLeft': target = (index - next + tabs.length) % tabs.length; break;
        default: return;
    }
    event.preventDefault();
    tabs[target].focus({ preventScroll: true });
    selectTab(tabs[target]);
});

// Full-size URLs are generated from the links in gallery.html.
const photos = [];
for (const link of document.querySelectorAll('.menu-item a[data-photo]')) {
    const id = link.hash.slice(1);
    const name = link.closest('.menu-item').querySelector('.item-name').textContent.trim();
    const variant = link.closest('.item-description') ? ' — ' + link.textContent.trim() : '';
    photos.push({ id, link, src: link.dataset.photo, caption: name + variant });
}

function restoreTab() {
    const url = new URL(location.href);
    // A shared dish link takes precedence even after closing the photo and reloading.
    if (url.searchParams.has('tab') && photos.some(item => item.id === url.hash.slice(1))) {
        url.searchParams.delete('tab');
        history.replaceState(history.state, '', url);
    }
    const drinks = url.hash === '#beverage' || (url.hash !== '#food' && url.searchParams.get('tab') === 'beverage');
    showTab(drinks ? 'beverage' : 'food');
}

// Pass a single row between translations. Hashes belong to the photo viewer.
const positionKey = 'chaduna.menuPosition';
dropdown.addEventListener('click', event => {
    const link = event.target.closest('a[hreflang]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (window.scrollY <= 0) return;
    // Align by the start of the row. Description heights vary between translations.
    const top = tabList.getBoundingClientRect().bottom;
    const center = window.innerHeight / 2;
    let nearest;
    let distance = Infinity;
    for (const row of document.querySelectorAll('.tab-content.active [data-item]')) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom <= top || rect.top >= window.innerHeight) continue;
        const delta = Math.abs(rect.top - center);
        if (delta < distance) {
            nearest = { item: row.dataset.item, top: rect.top };
            distance = delta;
        }
    }
    if (!nearest) return;
    try {
        sessionStorage.setItem(positionKey, JSON.stringify({
            ...nearest, to: link.pathname + link.search, from: location.pathname, time: Date.now()
        }));
    } catch {
        // The native language link still works without storage.
    }
});

function restorePosition() {
    let saved;
    try {
        const value = sessionStorage.getItem(positionKey);
        if (!value) return;
        sessionStorage.removeItem(positionKey);
        saved = JSON.parse(value);
    } catch {
        return;
    }
    if (!saved || location.hash || saved.to !== location.pathname + location.search ||
        !Number.isFinite(saved.time) || Date.now() - saved.time > 30000 || !Number.isFinite(saved.top) ||
        !document.referrer || new URL(document.referrer).pathname !== saved.from ||
        performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
    const rows = document.querySelectorAll('.tab-content.active [data-item]');
    const row = Array.from(rows).find(element => element.dataset.item === saved.item);
    if (!row) return;
    const align = () => window.scrollBy(0, row.getBoundingClientRect().top - saved.top);
    align();
    // The translated text may reflow when fonts load. Respect any intervening input.
    if (document.fonts.status !== 'loading') return;
    const input = new AbortController();
    for (const name of ['pointerdown', 'touchstart', 'wheel', 'keydown']) {
        window.addEventListener(name, () => input.abort(), { passive: true, signal: input.signal });
    }
    document.fonts.ready.then(() => {
        if (!input.signal.aborted && !location.hash && row.offsetHeight) align();
        input.abort();
    });
}

restoreTab();
tabList.setAttribute('role', 'tablist');
tabList.setAttribute('aria-labelledby', 'menu-title');
restorePosition();
window.addEventListener('popstate', restoreTab);
window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    dropdown.open = false;
    restoreTab();
});
window.initPhotoViewer?.(photos);
