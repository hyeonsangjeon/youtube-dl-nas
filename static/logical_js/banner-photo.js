(function() {
    'use strict';

    // A page in the back/forward cache can outlive the signed-in session.
    // Revalidate through the authenticated route before showing private content.
    window.addEventListener('pagehide', event => {
        if (event.persisted) document.documentElement.style.display = 'none';
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) window.location.reload();
    });

    const banner = document.querySelector('.harbor-banner');
    const scene = banner?.querySelector('.harbor-scene');
    const tools = banner?.querySelector('.banner-tools');
    const trigger = tools?.querySelector('.banner-photo-trigger');
    const dialog = document.getElementById('banner-photo-dialog');
    const username = document.querySelector('.user-chip')?.textContent.trim();
    if (!username || !scene || !trigger || !dialog?.showModal) return;

    // Keep local files and controls outside the download form.
    document.body.append(dialog);
    const preview = dialog.querySelector('.banner-photo-preview');
    const themes = Array.from(dialog.querySelectorAll('[data-theme]'));
    const shortcuts = tools.querySelectorAll('[data-theme]');
    const crop = dialog.querySelector('.banner-photo-crop');
    const slider = crop.querySelector('input');
    const file = dialog.querySelector('#banner-photo-file');
    const choose = dialog.querySelector('.banner-photo-choose');
    const save = dialog.querySelector('.banner-photo-save');
    const error = dialog.querySelector('.banner-photo-error');
    const strings = window.YDLNAS_I18N;
    const defaultTheme = 'harbor';
    let saved = {theme: defaultTheme};
    let draft;
    let axis;
    let loadingError = '';
    let saving = false;
    let decoding = false;
    let selection = 0;

    // One record per signed-in user and browser origin. Wait for the transaction
    // to commit before updating the banner, including when deleting a photo.
    function storedBanner(value) {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('youtube-dl-nas-banner', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('banners');
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const db = request.result;
                try {
                    const tx = db.transaction('banners', value ? 'readwrite' : 'readonly');
                    const store = tx.objectStore('banners');
                    let operation;
                    if (!value) operation = store.get(username);
                    else if (value.theme === defaultTheme) operation = store.delete(username);
                    else operation = store.put(value, username);
                    tx.oncomplete = () => resolve(operation.result);
                    tx.onabort = () => reject(tx.error);
                } catch (err) {
                    reject(err);
                } finally {
                    db.close();
                }
            };
        });
    }

    async function readPhoto(blob, x = 50, y = 50) {
        if (!(blob instanceof Blob) || !file.accept.split(',').includes(blob.type) ||
            !blob.size || blob.size > 20 * 1024 * 1024) {
            throw new Error('Invalid photo');
        }
        const url = URL.createObjectURL(blob);
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            return {blob, url, x, y, ratio: image.naturalWidth / image.naturalHeight};
        } catch (err) {
            URL.revokeObjectURL(url);
            throw err;
        }
    }

    function position(photo) {
        return photo.x + '% ' + photo.y + '%';
    }

    function applySaved() {
        for (const button of shortcuts) {
            button.setAttribute('aria-pressed', String(button.dataset.theme === saved.theme));
        }
        banner.classList.toggle('has-photo', !!saved.url);
        if (saved.theme) banner.dataset.scene = saved.theme;
        else delete banner.dataset.scene;
        scene.style.backgroundImage = saved.url ? 'url("' + saved.url + '")' : '';
        scene.style.backgroundPosition = saved.url ? position(saved) : '';
    }

    function updateSaveButton() {
        save.hidden = !draft?.url;
        save.disabled = saving || decoding || save.hidden ||
            (draft.url === saved.url && draft.x === saved.x && draft.y === saved.y);
    }

    function updatePosition() {
        updateSaveButton();
        slider.value = draft[axis];
        slider.setAttribute('aria-valuetext', slider.value + '%');
        crop.querySelector('output').value = slider.value + '%';
        preview.style.backgroundPosition = position(draft);
    }

    function renderPreview() {
        if (!dialog.open || !draft) return;
        const {width, height} = scene.getBoundingClientRect();
        if (!width || !height) return;
        const ratio = width / height;
        preview.style.aspectRatio = width + ' / ' + height;
        const theme = themes.find(button => button.dataset.theme === draft.theme);
        const url = theme ? theme.querySelector('img').src : draft.url;
        preview.style.backgroundImage = draft.theme === defaultTheme
            ? 'var(--harbor-photo)' : 'url("' + url + '")';
        crop.hidden = !!theme || Math.abs(draft.ratio / ratio - 1) < 0.001;
        preview.classList.toggle('is-croppable', !crop.hidden);
        if (theme) {
            preview.style.backgroundPosition = '';
        } else {
            // Cover crops exactly one axis. Keep both offsets for device rotation.
            axis = draft.ratio > ratio ? 'x' : 'y';
            crop.querySelector('label').textContent = strings[axis === 'x' ? 'banner.horizontal' : 'banner.vertical'];
            updatePosition();
        }
    }

    function setDraft(next) {
        // An older decode must not overwrite a new selection or a reopened dialog.
        selection++;
        decoding = false;
        if (draft?.url && draft.url !== saved.url) URL.revokeObjectURL(draft.url);
        draft = next;
        if (!draft) return;
        error.textContent = '';
        for (const button of themes) {
            button.setAttribute('aria-pressed', String(button.dataset.theme === draft.theme));
        }
        updateSaveButton();
        renderPreview();
    }

    function openEditor() {
        if (saving || dialog.open) return;
        dialog.showModal();
        setDraft({...saved});
        error.textContent = loadingError;
    }
    trigger.addEventListener('click', openEditor);
    dialog.addEventListener('cancel', event => {
        if (saving) event.preventDefault();
    });
    dialog.addEventListener('close', () => {
        if (dialog.open) return;
        preview.style.backgroundImage = '';
        setDraft(null);
    });
    dialog.querySelectorAll('.banner-photo-close, .banner-photo-cancel').forEach(button => {
        button.addEventListener('click', () => {
            if (!saving) dialog.close();
        });
    });

    for (const button of [...shortcuts, ...themes]) {
        button.addEventListener('click', () => commit({theme: button.dataset.theme}));
    }
    choose.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
        const selected = file.files[0];
        file.value = '';
        if (!selected || !dialog.open || saving) return;
        const ticket = ++selection;
        decoding = true;
        updateSaveButton();
        try {
            const photo = await readPhoto(selected.slice(0, selected.size, selected.type));
            if (ticket === selection && dialog.open) setDraft(photo);
            else URL.revokeObjectURL(photo.url);
        } catch (err) {
            if (ticket === selection) error.textContent = strings['banner.invalid'];
        } finally {
            if (ticket === selection) {
                decoding = false;
                updateSaveButton();
            }
        }
    });

    slider.addEventListener('input', () => {
        draft[axis] = slider.valueAsNumber;
        updatePosition();
    });
    let drag;
    preview.addEventListener('pointerdown', event => {
        if (crop.hidden || !event.isPrimary || event.button !== 0) return;
        const {width, height} = preview.getBoundingClientRect();
        const overflow = axis === 'x' ? height * draft.ratio - width : width / draft.ratio - height;
        if (overflow <= 0) return;
        preview.setPointerCapture(event.pointerId);
        drag = {x: event.clientX, y: event.clientY, offset: draft[axis], overflow};
    });
    preview.addEventListener('pointermove', event => {
        if (!preview.hasPointerCapture(event.pointerId) || !drag) return;
        const delta = axis === 'x' ? event.clientX - drag.x : event.clientY - drag.y;
        draft[axis] = Math.max(0, Math.min(100, Math.round(drag.offset - 100 * delta / drag.overflow)));
        updatePosition();
    });
    preview.addEventListener('lostpointercapture', () => { drag = null; });
    if (window.ResizeObserver) new ResizeObserver(renderPreview).observe(scene);
    else window.addEventListener('resize', renderPreview);

    async function commit(next) {
        if (saving) return;
        if (next.theme && next.theme === saved.theme && !loadingError) {
            if (dialog.open) dialog.close();
            return;
        }
        // A preset also cancels any in-flight photo decode. Leave the current
        // scene and editor draft untouched until the browser confirms the write.
        selection++;
        decoding = false;
        saving = true;
        dialog.inert = true;
        tools.setAttribute('aria-busy', 'true');
        try {
            const {theme, blob, x, y} = next;
            await storedBanner(theme ? {theme} : {blob, x, y});
            if (saved.url && saved.url !== next.url && saved.url !== draft?.url) {
                URL.revokeObjectURL(saved.url);
            }
            saved = next;
            loadingError = '';
            applySaved();
            if (dialog.open) dialog.close();
        } catch (err) {
            saving = false;
            dialog.inert = false;
            if (!dialog.open) openEditor();
            error.textContent = strings['banner.save_error'];
            error.scrollIntoView({block: 'nearest'});
        } finally {
            tools.setAttribute('aria-busy', 'false');
            dialog.inert = false;
            saving = false;
            updateSaveButton();
        }
    }

    save.addEventListener('click', () => {
        if (!save.disabled && draft?.url) return commit({...draft});
    });

    async function load() {
        tools.hidden = true;
        try {
            const item = await storedBanner();
            const theme = themes.find(button => button.dataset.theme === item?.theme);
            const next = item?.blob ? await readPhoto(item.blob, item.x, item.y)
                : {theme: theme?.dataset.theme || defaultTheme};
            if (saved.url) URL.revokeObjectURL(saved.url);
            saved = next;
            loadingError = '';
        } catch (err) {
            loadingError = strings['banner.load_error'];
        }
        applySaved();
        tools.hidden = false;
    }

    load();
})();
