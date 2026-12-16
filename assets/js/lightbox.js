// Both the menu and the gallery use real links until the viewer is available.
function initPhotoViewer(items, { onOpen, onClose } = {}) {
    if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal || !items.length) return;

    const labels = {
        en: ['Close', 'Previous photo', 'Next photo', 'Zoom in', 'Zoom out', 'Loading…', 'Could not load photo'],
        ru: ['Закрыть', 'Предыдущее фото', 'Следующее фото', 'Увеличить', 'Уменьшить', 'Загрузка…', 'Не удалось загрузить фото'],
        ka: ['დახურვა', 'წინა ფოტო', 'შემდეგი ფოტო', 'გადიდება', 'დაპატარავება', 'იტვირთება…', 'ფოტო ვერ ჩაიტვირთა'],
        de: ['Schließen', 'Vorheriges Foto', 'Nächstes Foto', 'Vergrößern', 'Verkleinern', 'Wird geladen…', 'Foto konnte nicht geladen werden'],
        fr: ['Fermer', 'Photo précédente', 'Photo suivante', 'Agrandir', 'Réduire', 'Chargement…', 'Impossible de charger la photo'],
        it: ['Chiudi', 'Foto precedente', 'Foto successiva', 'Ingrandisci', 'Riduci', 'Caricamento…', 'Impossibile caricare la foto'],
        es: ['Cerrar', 'Foto anterior', 'Foto siguiente', 'Ampliar', 'Reducir', 'Cargando…', 'No se pudo cargar la foto'],
        tr: ['Kapat', 'Önceki fotoğraf', 'Sonraki fotoğraf', 'Yakınlaştır', 'Uzaklaştır', 'Yükleniyor…', 'Fotoğraf yüklenemedi'],
        ar: ['إغلاق', 'الصورة السابقة', 'الصورة التالية', 'تكبير', 'تصغير', 'جارٍ التحميل…', 'تعذر تحميل الصورة'],
        zh: ['关闭', '上一张照片', '下一张照片', '放大', '缩小', '加载中…', '照片加载失败']
    };
    const [closeLabel, previousLabel, nextLabel, zoomIn, zoomOut, loading, failed] =
        labels[document.documentElement.lang] || labels.en;

    document.body.insertAdjacentHTML('beforeend', `
        <dialog id="lightbox" class="lightbox" aria-labelledby="lightbox-caption" dir="ltr">
            <div class="lightbox-tools">
                <span id="lightbox-count"></span>
                <button type="button" class="lightbox-zoom">
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/><path class="zoom-plus" d="M10 7v6"/>
                    </svg>
                </button>
                <button type="button" class="lightbox-close" autofocus>
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>
                </button>
            </div>
            <div class="lightbox-stage">
                <img id="lightbox-img" alt="" fetchpriority="high">
            </div>
            <div class="lightbox-controls">
                <button type="button" class="lightbox-prev">
                    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12H3m7-7-7 7 7 7"/></svg>
                </button>
                <p id="lightbox-caption" dir="auto" aria-live="polite" aria-atomic="true"></p>
                <button type="button" class="lightbox-next">
                    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h19m-7-7 7 7-7 7"/></svg>
                </button>
            </div>
        </dialog>`);
    const dialog = document.getElementById('lightbox');
    const stage = dialog.querySelector('.lightbox-stage');
    const photo = dialog.querySelector('#lightbox-img');
    const caption = dialog.querySelector('#lightbox-caption');
    const count = dialog.querySelector('#lightbox-count');
    const zoom = dialog.querySelector('.lightbox-zoom');
    const close = dialog.querySelector('.lightbox-close');
    const previous = dialog.querySelector('.lightbox-prev');
    const next = dialog.querySelector('.lightbox-next');
    close.setAttribute('aria-label', closeLabel);
    previous.setAttribute('aria-label', previousLabel);
    next.setAttribute('aria-label', nextLabel);
    stage.dataset.loading = loading;

    let index = -1;
    let opener;
    let closing = false;

    function resetZoom() {
        stage.classList.remove('zoomed');
        photo.style.width = '';
        zoom.setAttribute('aria-label', zoomIn);
        stage.scrollTo(0, 0);
    }

    function toggleZoom() {
        if (stage.classList.contains('zoomed')) return resetZoom();
        if (!photo.complete || !photo.naturalWidth) return;
        photo.style.width = photo.getBoundingClientRect().width * 2 + 'px';
        stage.classList.add('zoomed');
        zoom.setAttribute('aria-label', zoomOut);
        stage.scrollTo((stage.scrollWidth - stage.clientWidth) / 2,
                       (stage.scrollHeight - stage.clientHeight) / 2);
    }

    function showPhoto(position) {
        index = position;
        const item = items[index];
        resetZoom();
        stage.setAttribute('aria-busy', 'true');
        photo.alt = item.caption;
        photo.src = item.src;
        caption.textContent = item.caption;
        count.textContent = (index + 1) + ' / ' + items.length;
    }

    photo.addEventListener('load', () => stage.removeAttribute('aria-busy'));
    photo.addEventListener('error', () => {
        stage.removeAttribute('aria-busy');
        if (dialog.open) caption.textContent = failed + ' — ' + items[index].caption;
    });

    // A click creates one history entry. Swiping replaces only its photo,
    // so Back closes the viewer and Forward restores the last photo.
    function move(step) {
        const position = (index + step + items.length) % items.length;
        history.replaceState(history.state, '', '#' + items[position].id);
        showPhoto(position);
    }

    function restoreDialogFocus() {
        if (dialog.open && !dialog.contains(document.activeElement)) close.focus({ preventScroll: true });
    }

    function syncPhoto(event) {
        closing = false;
        const position = items.findIndex(item => item.id === location.hash.slice(1));
        if (position < 0) {
            if (!dialog.open) return;
            dialog.close();
            photo.removeAttribute('src');
            index = -1;
            // Back from a manually entered fragment restores the previous
            // scroll position. Keep the focus restored by dialog.close() too.
            if (opener.preserveScroll || event?.type !== 'popstate') {
                opener.link.focus({ preventScroll: opener.preserveScroll });
            }
            onClose?.();
            return;
        }

        const source = items.find(item => item.id === history.state?.photoOpener);
        opener = { link: (source || items[position]).link, preserveScroll: !!source };
        if (!dialog.open) {
            onOpen?.();
            showPhoto(position);
            dialog.showModal();
        } else if (position !== index) {
            showPhoto(position);
        }
        // Native fragment navigation can move focus outside the open dialog.
        restoreDialogFocus();
    }

    function dismiss() {
        if (closing) return;
        if (history.state?.photoOpener) {
            closing = true;
            history.back();
        } else {
            // A shared deep link may have no previous page on this site.
            history.replaceState(history.state, '', location.pathname + location.search);
            syncPhoto();
        }
    }

    for (const { link, id } of items) {
        link.setAttribute('aria-haspopup', 'dialog');
        link.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            history.pushState({ ...history.state, photoOpener: id }, '', '#' + id);
            event.preventDefault();
            syncPhoto();
        });
        link.addEventListener('keydown', event => {
            if (event.key === ' ') {
                event.preventDefault();
                link.click();
            }
        });
    }

    window.addEventListener('popstate', syncPhoto);
    window.addEventListener('hashchange', syncPhoto);
    window.addEventListener('pageshow', restoreDialogFocus);
    close.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        dismiss();
    });
    dialog.addEventListener('click', event => {
        if (event.target === stage || event.target === dialog) dismiss();
    });
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    zoom.addEventListener('click', toggleZoom);
    photo.addEventListener('click', toggleZoom);
    document.addEventListener('keydown', event => {
        if (!dialog.open || stage.classList.contains('zoomed') ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            move(event.key === 'ArrowLeft' ? -1 : 1);
        }
    });

    let start;
    stage.addEventListener('touchstart', event => {
        start = event.touches.length === 1 ? event.touches[0] : null;
    });
    stage.addEventListener('touchcancel', () => { start = null; });
    stage.addEventListener('touchend', event => {
        if (!start || stage.classList.contains('zoomed')) return;
        const dx = event.changedTouches[0].clientX - start.clientX;
        const dy = event.changedTouches[0].clientY - start.clientY;
        start = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
    });

    syncPhoto();
}
