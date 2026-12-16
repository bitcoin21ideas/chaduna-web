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
    const copy = {
        en: {
            title: 'new year’s eve dinner', day: '31 december', shortDay: '31 dec', count: '5 courses', unit: 'per person',
            dishes: [
                'salmon caviar platter',
                'dressed herring salad',
                'glazed carrots with beet chips and celery',
                'braised beef cheeks with brussels sprouts',
                '‘prosecco’ panna cotta with pistachio'
            ],
            close: 'close', book: 'book for 31 december', hint: 'choose “special event” in the booking form.'
        },
        ru: {
            title: 'новогодний ужин', day: '31 декабря', count: '5 блюд', unit: 'с человека',
            dishes: [
                'плато с икрой лосося',
                'сельдь под шубой',
                'глазированная морковь со свекольными чипсами и сельдереем',
                'томлёные говяжьи щёчки с брюссельской капустой',
                'панна-котта с просекко и фисташками'
            ],
            close: 'закрыть', book: 'забронировать на 31 декабря', hint: 'в форме выберите «special event».'
        },
        ka: {
            title: 'საახალწლო ვახშამი', day: '31 დეკემბერი', count: '5 კერძი', unit: 'ერთ ადამიანზე',
            dishes: [
                'ორაგულის ხიზილალის დაფა',
                'სალათა „შუბა“',
                'გლაზირებული სტაფილო, ჭარხლის ჩიფსებითა და ნიახურით',
                'მოთუშული საქონლის ლოყები ბრიუსელის კომბოსტოთი',
                '„პროსეკოს“ პანა-კოტა ფისტათი'
            ],
            close: 'დახურვა', book: 'დაჯავშნეთ 31 დეკემბრისთვის', hint: 'ფორმაში აირჩიეთ „special event“.'
        },
        de: {
            title: 'silvestermenü', day: '31. dezember', count: '5 gänge', unit: 'pro person',
            dishes: [
                'platte mit lachskaviar',
                'heringssalat im pelzmantel',
                'glasierte karotten mit rote-bete-chips und sellerie',
                'geschmorte rinderbäckchen mit rosenkohl',
                'prosecco-pannacotta mit pistazien'
            ],
            close: 'schließen', book: 'für den 31. dezember reservieren', hint: 'im formular „special event“ auswählen.'
        },
        es: {
            title: 'cena de nochevieja', day: '31 de diciembre', count: '5 platos', unit: 'por persona',
            dishes: [
                'tabla de huevas de salmón',
                'ensalada de arenque en capas',
                'zanahorias glaseadas con chips de remolacha y apio',
                'carrilleras de res estofadas con coles de bruselas',
                'panna cotta de prosecco con pistachos'
            ],
            close: 'cerrar', book: 'reservar para el 31 de diciembre', hint: 'elige «special event» en el formulario.'
        },
        fr: {
            title: 'dîner du réveillon', day: '31 décembre', count: '5 plats', unit: 'par personne',
            dishes: [
                'plateau d’œufs de saumon',
                'salade de hareng en fourrure',
                'carottes glacées, chips de betterave et céleri',
                'joues de bœuf braisées aux choux de bruxelles',
                'panna cotta au prosecco et aux pistaches'
            ],
            close: 'fermer', book: 'réserver pour le 31 décembre', hint: 'choisissez « special event » dans le formulaire.'
        },
        it: {
            title: 'cenone di capodanno', day: '31 dicembre', count: '5 portate', unit: 'a persona',
            dishes: [
                'tagliere con uova di salmone',
                'insalata di aringhe in pelliccia',
                'carote glassate con chips di barbabietola e sedano',
                'guance di manzo brasate con cavoletti di bruxelles',
                'panna cotta al prosecco con pistacchi'
            ],
            close: 'chiudi', book: 'prenota per il 31 dicembre', hint: 'seleziona “special event” nel modulo.'
        },
        tr: {
            title: 'yılbaşı yemeği', day: '31 aralık', count: '5 çeşit', unit: 'kişi başı',
            dishes: [
                'somon havyarı tabağı',
                'kürk mantolu ringa balığı salatası',
                'glazelenmiş havuç, yanında pancar cipsi ve kereviz',
                'brüksel lahanasıyla ağır ateşte pişirilmiş dana yanağı',
                'antep fıstıklı prosecco panna cotta'
            ],
            close: 'kapat', book: '31 aralık için yer ayırtın', hint: 'formda “special event” seçeneğini seçin.'
        },
        zh: {
            title: '跨年晚宴', day: '12月31日', count: '5 道菜', unit: '每位',
            dishes: [
                '三文鱼籽拼盘',
                '俄式千层鲱鱼沙拉',
                '挂汁胡萝卜配甜菜脆片和芹菜',
                '慢炖牛脸颊肉配抱子甘蓝',
                '普罗塞克起泡酒意式奶冻配开心果'
            ],
            close: '关闭', book: '预订12月31日晚宴', hint: '请在预订表中选择“special event”。'
        },
        ar: {
            title: 'عشاء ليلة رأس السنة', day: '31 ديسمبر', count: '5 أطباق', unit: 'للشخص الواحد',
            dishes: [
                'طبق كافيار السلمون',
                'سلطة الرنجة بطبقات الخضار',
                'جزر مزجّج مع الكرفس ورقائق الشمندر',
                'خدود بقر مطهوة ببطء مع كرنب بروكسل',
                'بانا كوتا بالبروسيكو والفستق'
            ],
            close: 'إغلاق', book: 'احجز ليوم 31 ديسمبر', hint: 'اختر «special event» في نموذج الحجز.'
        }
    }[lang];

    const date = lang === 'zh' ? '2026年' + copy.day : copy.day + ' 2026';
    const amount = `<bdi dir="ltr">${price}</bdi>`;
    const rate = lang === 'tr' || lang === 'zh' ? `${copy.unit} ${amount}` : `${amount} ${copy.unit}`;
    const menu = document.body.dataset.page === 'menu';
    const arrow = `<svg width="19" height="11" viewBox="0 0 19 11" aria-hidden="true">
        <path d="M0 5.5H18m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.4"/>
    </svg>`;
    const details = home || menu
        ? `${copy.count} · ${amount}`
        : `${rate} ${arrow}`;
    const invite = document.createElement('button');
    invite.className = 'new-year-invite';
    invite.type = 'button';
    invite.setAttribute('aria-haspopup', 'dialog');
    invite.innerHTML = `
        <span>${copy.title}</span>
        <small>${copy.shortDay || copy.day} · ${details}</small>`;
    target.before(invite);

    const dialog = document.createElement('dialog');
    dialog.className = 'new-year-dialog';
    dialog.setAttribute('aria-labelledby', 'dinner-title');
    dialog.innerHTML = `
        <div class="dinner-panel">
            <h2 id="dinner-title" tabindex="-1" autofocus>${copy.title}</h2>
            <button type="button" aria-label="${copy.close}">
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 5 19 19M5 19 19 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
            </button>
            <p><time datetime="2026-12-31">${date}</time> · ${rate}</p>
            <ul role="list">${copy.dishes.map(dish => `<li>${dish}</li>`).join('')}</ul>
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
