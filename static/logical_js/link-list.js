(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.YDLNAS_LINK_LIST = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
    const limit = 20;
    const maxTextLength = 65536;
    const tracking = new Set(['fbclid', 'feature', 'gclid', 'igsh', 'si', 'start', 't', 'time_continue']);
    const wrappers = new Map([['<', '>'], ['(', ')'], ['"', '"'], ["'", "'"], ['“', '”']]);

    function withoutTrailingSlashes(path) {
        let end = path.length;
        while (end && path[end - 1] === '/') end--;
        return path.slice(0, end);
    }

    // Keep URL classification shared by the regular form and link review.
    // The server checks the source and scope again on every queue request.
    function classifyPlaylistUrl(value) {
        let parsed;
        try { parsed = value instanceof URL ? value : new URL(value); } catch { return 'single'; }
        const host = parsed.hostname.toLowerCase();
        const path = withoutTrailingSlashes(parsed.pathname.toLowerCase());
        const query = new Map(Array.from(parsed.searchParams, ([key, item]) => [key.toLowerCase(), item]));
        if (host.includes('youtube.com') || host.includes('youtu.be')) {
            const video = query.get('v') || host.includes('youtu.be') || path.startsWith('/shorts/');
            if (query.get('list')) return video ? 'video_playlist' : 'playlist';
            if (path === '/playlist') return 'playlist';
            if (/^\/(channel|c|user)\//.test(path) || path.startsWith('/@')) return 'channel';
        }
        if (['playlist', 'album', 'set'].some(key => query.get(key))) return 'playlist';
        if (/(^|\/)(playlists?|channels?)(\/|$)/.test(path)) return 'playlist';
        return 'single';
    }

    // Mirror normalize_media_url for comparison only. Never rewrite a submitted URL.
    function comparisonKey(parsed) {
        const params = Array.from(parsed.searchParams).filter(([key]) =>
            !tracking.has(key.toLowerCase()) && !/^utm_/i.test(key));
        return JSON.stringify([parsed.origin, withoutTrailingSlashes(parsed.pathname), params.sort()]);
    }

    function parse(text) {
        const result = { items: [], duplicates: 0, invalid: 0, playlists: 0, error: '' };
        if (text.length > maxTextLength) {
            result.error = 'links.too_long';
            return result;
        }
        const seen = new Set();
        for (const token of text.trim().split(/\s+/)) {
            // Allow copied lists, titles and angle-bracket links without treating
            // an embedded URL in another URL's query as a second download.
            const url = wrappers.get(token[0]) === token.at(-1) ? token.slice(1, -1) : token;
            if (!/^[a-z][\w+.-]*:\/\//i.test(url)) continue;
            let parsed;
            try { parsed = new URL(url); } catch { result.invalid++; continue; }
            if (!/^https?:\/\/[^/]/i.test(url) || parsed.username || parsed.password ||
                /[\\<>"\u0000-\u001f]/.test(url)) {
                result.invalid++;
                continue;
            }
            const kind = classifyPlaylistUrl(parsed);
            if (kind === 'playlist' || kind === 'channel') {
                result.playlists++;
                continue;
            }
            const key = comparisonKey(parsed);
            if (seen.has(key)) { result.duplicates++; continue; }
            if (seen.size >= limit) {
                result.error = 'links.limit';
                result.items = [];
                break;
            }
            seen.add(key);
            result.items.push({ url, key, host: parsed.host, path: parsed.pathname + parsed.search + parsed.hash, kind });
        }
        return result;
    }

    // One ordinary, authenticated request at a time. A rejected source does
    // not prevent the next link, but stop on auth, capacity or transport errors.
    async function enqueue(items, profile, submit, report, stopped) {
        const counts = { queued: 0, duplicate: 0, remaining: [] };
        let halted = false;
        for (const item of items) {
            if (halted || stopped()) {
                report(item, 'links.unsent');
                counts.remaining.push(item.url);
                continue;
            }
            report(item, 'links.sending');
            try {
                const response = await submit({ ...profile, url: item.url, playlist_mode: 'single' });
                if (response.duplicate) {
                    counts.duplicate++;
                    report(item, response.duplicate_type === 'history' ? 'batch.status_downloaded' : 'batch.status_queued');
                } else if (response.queued === true) {
                    counts.queued++;
                    report(item, 'activity.queued');
                } else {
                    throw new Error('Unexpected queue response');
                }
            } catch (error) {
                counts.remaining.push(item.url);
                report(item, 'links.failed', error);
                halted = error.status !== 400;
            }
        }
        return counts;
    }

    function mount({ t, readNaming, submit, explain, onAccepted, onFinish }) {
        const byId = id => document.getElementById(id);
        const dialog = byId('link-list');
        if (!dialog?.showModal) return;
        const trigger = byId('open-link-list');
        const source = byId('url');
        const input = byId('link-list-text');
        const editor = byId('link-list-editor');
        const format = byId('link-list-format');
        const language = byId('link-list-language');
        const options = byId('link-list-options');
        const note = byId('link-list-note');
        const list = byId('link-list-items');
        const summary = byId('link-list-summary');
        const close = byId('link-list-close');
        const action = byId('link-list-submit');
        let items = [];
        let naming;
        let remaining = null;
        let sending = false;
        let stop = false;

        function updateProfile() {
            language.hidden = !['srt', 'vtt'].includes(format.value);
            const extras = [];
            if (naming.example) extras.push(t('naming.preview') + ' · ' + naming.example);
            else if (byId('filename-style').value !== 'default') extras.push(byId('filename-style').selectedOptions[0].text);
            if (language.hidden && byId('write-thumbnail').checked) extras.push(t('composer.thumbnail_sidecar'));
            if (!naming.example && byId('filename-title').value.trim()) extras.push(t('links.original_titles'));
            if (items.some(item => item.kind === 'video_playlist')) extras.push(t('composer.playlist_single'));
            options.textContent = extras.join(' · ');
            options.hidden = !extras.length;
        }

        function updateCount() {
            const count = items.filter(item => item.checkbox.checked).length;
            summary.textContent = t('links.selected', { count, total: items.length });
            action.disabled = !count;
        }

        function render() {
            const omitted = new Set(items.filter(item => !item.checkbox.checked).map(item => item.key));
            const result = parse(input.value);
            const notices = [];
            if (result.error) notices.push(t(result.error, { limit }));
            else {
                for (const key of ['duplicates', 'playlists', 'invalid']) {
                    if (result[key]) notices.push(t(`links.${key}`, { count: result[key] }));
                }
                if (!notices.length && !result.items.length && input.value.trim()) notices.push(t('links.not_found'));
            }
            note.textContent = notices.join(' ');
            note.hidden = !notices.length;
            list.replaceChildren();
            items = result.items;
            updateProfile();
            for (const item of items) {
                const row = document.createElement('li');
                row.innerHTML = '<label><input type="checkbox"><span dir="ltr"><strong></strong><small></small></span></label><span></span>';
                item.checkbox = row.querySelector('input');
                item.checkbox.checked = !omitted.has(item.key);
                item.row = row;
                row.querySelector('strong').textContent = item.host;
                row.querySelector('small').textContent = item.path;
                list.append(row);
            }
            updateCount();
        }

        function edit(text, pasted = false) {
            remaining = null;
            items = [];
            editor.hidden = format.disabled = language.disabled = false;
            input.value = text;
            action.textContent = t('composer.submit');
            render();
            editor.open = !pasted || !items.length;
        }

        function open(text, pasted = false) {
            if (sending || dialog.open) return;
            naming = readNaming(true);
            if (!naming) {
                // Keep a paste in this editor only until the naming error is corrected.
                if (pasted) input.value = text;
                return;
            }
            for (const [select, original] of [[format, byId('selResolution')], [language, byId('selSubtitleLanguage')]]) {
                if (!select.options.length) select.replaceChildren(...original.cloneNode(true).children);
                select.value = original.value;
            }
            edit(text, pasted);
            dialog.showModal();
            if (editor.open) input.focus();
        }

        async function send() {
            const selected = items.filter(item => item.checkbox.checked);
            if (!selected.length || sending) return;
            sending = true;
            stop = false;
            const profile = {
                resolution: language.hidden ? format.value : format.value + '|' + language.value,
                write_thumbnail: language.hidden && byId('write-thumbnail').checked,
                ...naming.fields
            };
            note.hidden = editor.hidden = format.disabled = language.disabled = true;
            for (const item of items) {
                item.row.hidden = !item.checkbox.checked;
                item.checkbox.disabled = true;
            }
            action.textContent = t('links.stop');
            let sent = 0;
            function report(item, key, error) {
                item.row.dataset.status = error ? 'error' : key;
                item.row.lastElementChild.textContent = error ? explain(error) : t(key);
                if (key === 'links.sending') {
                    summary.textContent = t('links.progress', { count: ++sent, total: selected.length });
                } else if (key === 'activity.queued' || key.startsWith('batch.')) {
                    onAccepted(item.url, key === 'activity.queued' ? profile.resolution : null);
                }
            }
            const counts = await enqueue(selected, profile, submit, report, () => stop);
            sending = false;
            remaining = counts.remaining;
            summary.textContent = t('links.results', counts);
            action.textContent = remaining.length ? t('links.edit', { count: remaining.length }) : t('common.done');
            action.disabled = false;
            onFinish();
        }

        function stopSending() {
            stop = true;
            action.textContent = t('links.stopping');
            action.disabled = true;
        }

        byId('link-list-hint').textContent = t('links.hint', { limit });
        trigger.hidden = false;
        trigger.addEventListener('click', () => open(input.value || source.value));
        source.addEventListener('paste', event => {
            const text = event.clipboardData?.getData('text/plain').trim();
            if (!text || !/\s/.test(text) || !/https?:\/\//i.test(text)) return;
            event.preventDefault();
            if (!trigger.disabled) open(text, true);
        });
        input.addEventListener('input', render);
        format.addEventListener('change', updateProfile);
        list.addEventListener('change', updateCount);
        action.addEventListener('click', () => {
            if (sending) stopSending();
            else if (!remaining) send();
            else if (!remaining.length) dialog.close();
            else {
                edit(remaining.join('\n'));
                input.focus();
            }
        });
        close.addEventListener('click', () => sending ? stopSending() : dialog.close());
        dialog.addEventListener('cancel', event => {
            if (sending) { event.preventDefault(); stopSending(); }
        });
        dialog.addEventListener('close', () => {
            if (dialog.open) return;
            items = [];
            naming = null;
            remaining = null;
            input.value = '';
            list.replaceChildren();
        });
    }

    return { classifyPlaylistUrl, parse, enqueue, mount };
});
