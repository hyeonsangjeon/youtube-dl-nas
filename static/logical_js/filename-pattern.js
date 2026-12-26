(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.YDLNAS_FILENAME = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
    'use strict';

    // Only these buttons generate metadata expressions. Never interpret user
    // text as yt-dlp syntax, a path, or an output extension.
    const tokens = new Map([
        ['title', '%(title)s'],
        ['channel', '%(channel)s'],
        ['upload_date', '%(upload_date)s'],
        ['iso_date', '%(upload_date>%Y-%m-%d)s'],
        ['uploader', '%(uploader)s'],
        ['playlist_title', '%(playlist_title)s'],
        ['playlist_index', '%(playlist_index)03d'],
        ['height', '%(height)s']
    ]);
    const separators = [' - ', '_', ' ', '.', ''];
    const initial = ['upload_date', 'title'];

    function prepare({ style, title = '', parts = [], prefix = '', separator = ' - ' }, multiple = false) {
        if (style !== 'custom') {
            const fields = { filename_style: style };
            if (!multiple) fields.filename_title = title.trim();
            return { fields };
        }
        if (!parts.length) return { error: 'naming.required' };
        if (parts.length > 8 || new Set(parts).size !== parts.length ||
            !parts.every(key => tokens.has(key)) || !separators.includes(separator) ||
            /[\p{Cc}\p{Cf}\p{Cs}\/\\:*?"<>|%$]/u.test(prefix)) {
            return { error: 'naming.invalid' };
        }

        const text = prefix.trim();
        const pattern = [text, ...parts.map(key => tokens.get(key))].filter(Boolean).join(separator);
        if (/^[.~-]/.test(pattern)) return { error: 'naming.start' };
        if (pattern.includes('..')) return { error: 'naming.dots' };
        const encoder = new TextEncoder();
        const literals = encoder.encode(text).length + (parts.length - (text ? 0 : 1)) * separator.length;
        if (literals > 80) return { error: 'naming.literals', bytes: literals };
        const bytes = encoder.encode(pattern).length;
        if (bytes > 160) return { error: 'naming.long', bytes };
        return { fields: { filename_style: 'default', filename_title: '', filename_template: pattern } };
    }

    function mount(t) {
        const byId = id => document.getElementById(id);
        const style = byId('filename-style');
        const title = byId('filename-title');
        const prefix = byId('filename-prefix');
        const separator = byId('filename-separator');
        const builder = byId('filename-builder');
        const order = byId('filename-order');
        const available = byId('filename-add');
        const example = byId('filename-preview');
        const warning = byId('filename-error');
        const samples = {
            title: t('naming.sample_title'), channel: 'Popo TV', uploader: 'Popo',
            upload_date: '20261225', iso_date: '2026-12-25', playlist_title: t('naming.sample_playlist'),
            playlist_index: '003', height: '1080'
        };
        let parts = [...initial];

        function preview(multiple = false) {
            const result = prepare({
                style: style.value, title: title.value, parts,
                prefix: prefix.value, separator: separator.value
            }, multiple);
            if (style.value !== 'custom') return result;

            const invalid = Boolean(result.error);
            const message = invalid ? t(result.error, { bytes: result.bytes }) : '';
            warning.hidden = !invalid;
            if (warning.textContent !== message) warning.textContent = message;
            prefix.setAttribute('aria-invalid', String(invalid && parts.length > 0));
            example.hidden = invalid;
            if (!invalid) {
                example.querySelector('bdi').textContent = [prefix.value.trim(), ...parts.map(key => samples[key])]
                    .filter(Boolean).join(separator.value);
                result.example = example.textContent;
            }
            return result;
        }

        function render() {
            order.replaceChildren();
            order.parentElement.hidden = !parts.length;
            for (const [index, key] of parts.entries()) {
                const item = document.createElement('li');
                const label = t(`naming.${key}`);
                const name = document.createElement('span');
                name.textContent = label;
                item.dataset.field = key;
                item.append(name);
                for (const action of ['up', 'down', 'remove']) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.title = t(`naming.${action}`, { name: label });
                    button.setAttribute('aria-label', button.title);
                    button.dataset.action = action;
                    button.disabled = (action === 'up' && index === 0) || (action === 'down' && index === parts.length - 1);
                    button.innerHTML = action === 'remove' ?
                        '<svg class="harbor-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>' :
                        '<svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#down"/></svg>';
                    item.append(button);
                }
                order.append(item);
            }
            for (const button of available.children) button.hidden = parts.includes(button.dataset.add);
            available.parentElement.hidden = parts.length === tokens.size;
            preview();
        }

        for (const key of tokens.keys()) {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.add = key;
            button.innerHTML = '<svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#plus"/></svg>';
            button.append(t(`naming.${key}`));
            button.addEventListener('click', () => {
                parts.push(key);
                render();
                (available.querySelector('button:not([hidden])') || order.lastElementChild.querySelector('button:enabled')).focus({ preventScroll: true });
            });
            available.append(button);
        }

        order.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button || button.disabled) return;
            const index = parts.indexOf(button.parentElement.dataset.field);
            const action = button.dataset.action;
            const [key] = parts.splice(index, 1);
            const next = action === 'up' ? index - 1 : index + 1;
            if (action !== 'remove') parts.splice(next, 0, key);
            render();
            const row = order.children[action === 'remove' ? Math.min(index, parts.length - 1) : next];
            const target = row?.querySelector('[data-action="' + action + '"]:enabled') ||
                row?.querySelector('button:enabled') || available.querySelector('button:not([hidden])');
            target.focus({ preventScroll: true });
        });

        function sync() {
            const custom = style.value === 'custom';
            title.closest('label').hidden = title.disabled = custom;
            builder.hidden = byId('filename-extras').hidden = !custom;
            if (custom) render();
        }

        byId('filename-reset').addEventListener('click', () => {
            parts = [...initial];
            prefix.value = '';
            separator.selectedIndex = 0;
            render();
        });
        style.addEventListener('change', sync);
        prefix.addEventListener('input', () => preview());
        separator.addEventListener('change', () => preview());
        sync();
        return function read(multiple = false) {
            const result = preview(multiple);
            if (!result.error) return result;
            byId('download-options').open = true;
            (parts.length ? prefix : available.querySelector('button:not([hidden])')).focus();
            warning.scrollIntoView({ block: 'nearest' });
            return null;
        };
    }

    return { prepare, mount };
});
