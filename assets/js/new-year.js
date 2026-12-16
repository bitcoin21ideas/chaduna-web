// The dinner is offered through December 31 in Tbilisi, regardless of the guest's time zone.
(() => {
    const expires = Date.parse('2027-01-01T00:00:00+04:00');
    if (Date.now() >= expires || !window.HTMLDialogElement?.prototype.showModal) return;

    const home = document.body.classList.contains('landing');
    const target = document.querySelector('main .nav-links, main .tabs, #booking-form');
    const seenKey = 'chaduna.new-year-2027';
    const fragment = '#new-year';
    const price = '250 ₾';
    const lang = document.documentElement.lang;
    const dishes = [
        'salmon caviar platter',
        'dressed herring salad',
        'glazed carrots with beet chips and celery',
        'braised beef cheeks with brussels sprouts',
        '‘prosecco’ panna cotta with pistachio'
    ];
    const copy = {
        en: {
            title: 'new year’s eve dinner', day: '31 december', shortDay: '31 dec', count: '5 courses', unit: 'per person',
            schedule: 'start at 21:00 · vinyl selection',
            wine: 'a bottle of sparkling wine for each table',
            close: 'close', book: 'book for 31 december', hint: 'choose “special event” in the booking form.'
        },
        ru: {
            title: 'новогодний ужин', day: '31 декабря', count: '5 блюд', unit: 'с человека',
            schedule: 'начало в 21:00 · музыка с винила',
            wine: 'каждому столику – бутылка игристого',
            close: 'закрыть', book: 'забронировать на 31 декабря', hint: 'в форме выберите «special event».'
        },
        ka: {
            title: 'საახალწლო ვახშამი', day: '31 დეკემბერი', count: '5 კერძი', unit: 'ერთ ადამიანზე',
            schedule: 'დასაწყისი 21:00 · მუსიკა ვინილზე',
            wine: 'თითოეულ მაგიდას თითო ბოთლი ცქრიალა ღვინო',
            close: 'დახურვა', book: 'დაჯავშნეთ 31 დეკემბრისთვის', hint: 'ფორმაში აირჩიეთ „special event“.'
        },
        de: {
            title: 'silvestermenü', day: '31. dezember', count: '5 gänge', unit: 'pro person',
            schedule: 'beginn um 21:00 · musik vom vinyl',
            wine: 'eine flasche schaumwein pro tisch',
            close: 'schließen', book: 'für den 31. dezember reservieren', hint: 'im formular „special event“ auswählen.'
        },
        es: {
            title: 'cena de nochevieja', day: '31 de diciembre', count: '5 platos', unit: 'por persona',
            schedule: 'inicio a las 21:00 · música en vinilo',
            wine: 'una botella de vino espumoso por mesa',
            close: 'cerrar', book: 'reservar para el 31 de diciembre', hint: 'elige «special event» en el formulario.'
        },
        fr: {
            title: 'dîner du réveillon', day: '31 décembre', count: '5 plats', unit: 'par personne',
            schedule: 'début à 21:00 · sélection vinyle',
            wine: 'une bouteille de vin pétillant par table',
            close: 'fermer', book: 'réserver pour le 31 décembre', hint: 'choisissez « special event » dans le formulaire.'
        },
        it: {
            title: 'cenone di capodanno', day: '31 dicembre', count: '5 portate', unit: 'a persona',
            schedule: 'inizio alle 21:00 · musica su vinile',
            wine: 'una bottiglia di spumante per tavolo',
            close: 'chiudi', book: 'prenota per il 31 dicembre', hint: 'seleziona “special event” nel modulo.'
        },
        tr: {
            title: 'yılbaşı yemeği', day: '31 aralık', count: '5 çeşit', unit: 'kişi başı',
            schedule: 'başlangıç 21:00 · plak seçkisi',
            wine: 'her masaya bir şişe köpüklü şarap',
            close: 'kapat', book: '31 aralık için yer ayırtın', hint: 'formda “special event” seçeneğini seçin.'
        },
        zh: {
            title: '跨年晚宴', day: '12月31日', count: '5 道菜', unit: '每位',
            schedule: '21:00 开始 · 黑胶唱片精选',
            wine: '每桌一瓶起泡酒',
            close: '关闭', book: '预订12月31日晚宴', hint: '请在预订表中选择“special event”。'
        },
        ar: {
            title: 'عشاء ليلة رأس السنة', day: '31 ديسمبر', count: '5 أطباق', unit: 'للشخص الواحد',
            schedule: 'البداية الساعة 21:00 · موسيقى من أسطوانات الفينيل',
            wine: 'زجاجة نبيذ فوار لكل طاولة',
            close: 'إغلاق', book: 'احجز ليوم 31 ديسمبر', hint: 'اختر «special event» في نموذج الحجز.'
        }
    }[lang];

    const date = lang === 'zh' ? '2026年' + copy.day : copy.day + ' 2026';
    const amount = `<bdi dir="ltr">${price}</bdi>`;
    const rate = lang === 'tr' || lang === 'zh' ? `${copy.unit} ${amount}` : `${amount} ${copy.unit}`;
    const menu = document.body.dataset.page === 'menu';
    const arrow = `<svg width="19" height="19" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path data-icon="arrow-right" d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></svg>`;
    const details = home || menu
        ? `${copy.count} · ${amount}`
        : `${rate} ${arrow}`;
    const invite = document.createElement('button');
    invite.className = 'new-year-invite';
    invite.type = 'button';
    invite.setAttribute('aria-haspopup', 'dialog');
    invite.innerHTML = `
        <span>${copy.title}</span>
        <small>${copy.shortDay || copy.day} · ${details}</small>
        <small>${copy.schedule}</small>`;
    target.before(invite);

    const dialog = document.createElement('dialog');
    dialog.className = 'new-year-dialog';
    dialog.setAttribute('aria-labelledby', 'dinner-title');
    dialog.innerHTML = `
        <div class="dinner-panel">
            <h2 id="dinner-title" tabindex="-1" autofocus>${copy.title}</h2>
            <button type="button" aria-label="${copy.close}">
                <svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path data-icon="x" d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></svg>
            </button>
            <p><time datetime="2026-12-31">${date}</time> · ${rate}</p>
            <p>${copy.schedule}</p>
            <ul role="list" lang="en" dir="ltr">${dishes.map(dish => `<li>${dish}</li>`).join('')}</ul>
            <p class="dinner-wine">${copy.wine}</p>
            <a class="book-btn" href="/reserve.html#booking-form" data-track="New-Year-Booking">${copy.book}</a>
            <p class="dinner-hint">${copy.hint}</p>
        </div>`;
    document.body.append(dialog);

    function showDinner() {
        if (dialog.open || Date.now() >= expires) return;
        dialog.showModal();
        try {
            localStorage.setItem(seenKey, '1');
        } catch {
            // The invitation and shared link work without storage.
        }
    }

    invite.addEventListener('click', showDinner);
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.querySelector('a').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
        if (location.hash === fragment) history.replaceState(history.state, '', location.pathname + location.search);
    });

    if (home) {
        window.addEventListener('hashchange', () => {
            if (location.hash === fragment) showDinner();
        });
        if (location.hash === fragment) showDinner();
        else if (!location.hash) {
            setTimeout(() => {
                // Recheck after the delay in case a guest has already opened the invitation or sidebar.
                if (document.hidden || location.hash || document.activeElement !== document.body ||
                    document.documentElement.classList.contains('sidebar-open')) return;
                try {
                    if (localStorage.getItem(seenKey)) return;
                } catch {
                    return;
                }
                showDinner();
            }, 2500);
        }
    }

    // Also expire an open tab or a page restored from the back/forward cache.
    function expire() {
        if (Date.now() < expires) return;
        dialog.close();
        dialog.remove();
        invite.remove();
    }
    window.addEventListener('pageshow', expire);
    setTimeout(expire, expires - Date.now());
})();
