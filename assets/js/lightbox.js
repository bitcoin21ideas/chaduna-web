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
                    <svg class="zoom-plus" width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path data-icon="magnifying-glass-plus" d="M152,112a8,8,0,0,1-8,8H120v24a8,8,0,0,1-16,0V120H80a8,8,0,0,1,0-16h24V80a8,8,0,0,1,16,0v24h24A8,8,0,0,1,152,112Zm77.66,117.66a8,8,0,0,1-11.32,0l-50.06-50.07a88.11,88.11,0,1,1,11.31-11.31l50.07,50.06A8,8,0,0,1,229.66,229.66ZM112,184a72,72,0,1,0-72-72A72.08,72.08,0,0,0,112,184Z"/></svg>
                    <svg class="zoom-minus" width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path data-icon="magnifying-glass-minus" d="M152,112a8,8,0,0,1-8,8H80a8,8,0,0,1,0-16h64A8,8,0,0,1,152,112Zm77.66,117.66a8,8,0,0,1-11.32,0l-50.06-50.07a88.11,88.11,0,1,1,11.31-11.31l50.07,50.06A8,8,0,0,1,229.66,229.66ZM112,184a72,72,0,1,0-72-72A72.08,72.08,0,0,0,112,184Z"/></svg>
                </button>
                <button type="button" class="lightbox-close" autofocus>
                    <svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path data-icon="x" d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></svg>
                </button>
            </div>
            <div class="lightbox-stage">
                <img id="lightbox-img" alt="" fetchpriority="high">
            </div>
            <div class="lightbox-controls">
                <button type="button" class="lightbox-prev">
                    <svg width="26" height="26" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path data-icon="arrow-left" d="M224,128a8,8,0,0,1-8,8H59.31l58.35,58.34a8,8,0,0,1-11.32,11.32l-72-72a8,8,0,0,1,0-11.32l72-72a8,8,0,0,1,11.32,11.32L59.31,120H216A8,8,0,0,1,224,128Z"/></svg>
                </button>
                <p id="lightbox-caption" dir="auto" aria-live="polite" aria-atomic="true"></p>
                <button type="button" class="lightbox-next">
                    <svg width="26" height="26" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path data-icon="arrow-right" d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></svg>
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
