(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }
    if (root) {
        root.YDLNAS_MEDIA_UI = api;
    }
})(typeof window !== 'undefined' ? window : globalThis, function() {
    function escapeHtml(value) {
        return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function(char) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
        });
    }

    function formatBytes(sizeValue, locale, binary = false) {
        const size = Number(sizeValue || 0);
        if (!Number.isFinite(size) || size <= 0) {
            return '0 B';
        }
        const units = binary ? ['B', 'KiB', 'MiB', 'GiB', 'TiB'] : ['B', 'KB', 'MB', 'GB', 'TB'];
        let value = size;
        let unit = 0;
        while (value >= 1024 && unit < units.length - 1) {
            value /= 1024;
            unit++;
        }
        const precision = value >= 10 || unit === 0 ? 0 : 1;
        return new Intl.NumberFormat(locale || 'en', {
            minimumFractionDigits: binary ? 0 : precision,
            maximumFractionDigits: binary ? 2 : precision
        }).format(value) + ' ' + units[unit];
    }

    function safeThumbnailUrl(value) {
        const thumbnail = String(value || '').trim();
        return /^https?:\/\//i.test(thumbnail) || /^\/static\/thumbnail\//.test(thumbnail) ? thumbnail : '';
    }

    function fileHref(item, preview) {
        return '/static/' + (preview ? 'preview' : 'downfolder') + '/' + encodeURIComponent(item.uuid);
    }

    function closePreview() {
        const dialog = document.querySelector('.media-preview-dialog[open]');
        if (dialog) {
            dialog.close();
        }
    }

    function trapFocus(event, container) {
        if (event.key !== 'Tab' || !container) {
            return;
        }
        const controls = Array.from(container.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(function(element) { return element.getClientRects().length > 0; });
        if (!controls.length) {
            return;
        }
        const first = controls[0];
        const last = controls[controls.length - 1];
        const outside = !container.contains(document.activeElement);
        if (event.shiftKey && (document.activeElement === first || outside)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || outside)) {
            event.preventDefault();
            first.focus();
        }
    }

    // Absence means opt-out. A saved empty list means opt-in with no unfinished files.
    // Only opaque library IDs and numbers belong here, never the title, path or source.
    const positionLimit = 50;
    const libraryId = /^(?:file-)?[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

    function playbackStore(scope, storage) {
        if (!/^[a-f0-9]{32}$/.test(scope || '')) return null;
        const key = 'youtube-dl-nas.playback.v1.' + scope;

        function read() {
            const raw = storage.getItem(key);
            if (raw === null || raw.length > 8192) return null;
            let rows;
            try { rows = JSON.parse(raw); } catch { return null; }
            if (!Array.isArray(rows) || rows.length > positionLimit) return null;
            const valid = rows.every(row => Array.isArray(row) && row.length === 3 &&
                typeof row[0] === 'string' && libraryId.test(row[0]) &&
                Number.isSafeInteger(row[1]) && row[1] >= 0 &&
                Number.isSafeInteger(row[2]) && row[2] >= 5);
            return valid ? rows : null;
        }

        function size(item) {
            return Number.isSafeInteger(item.file_size_bytes) && item.file_size_bytes > 0 ? item.file_size_bytes : 0;
        }

        return {
            key,
            enabled: () => read() !== null,
            enable(value) {
                if (!value) storage.removeItem(key);
                else if (read() === null) storage.setItem(key, '[]');
            },
            get(item) {
                const row = read()?.find(entry => entry[0] === item.uuid && entry[1] === size(item));
                return row ? row[2] : 0;
            },
            save(item, seconds, duration) {
                if (typeof item.uuid !== 'string' || !libraryId.test(item.uuid) ||
                    !Number.isFinite(duration) || duration <= 0 || !Number.isFinite(seconds)) return;
                // Re-read so closing a second tab can never undo an opt-out.
                const rows = read();
                if (!rows) return;
                const next = rows.filter(row => row[0] !== item.uuid);
                if (seconds >= 5 && seconds < duration - 5) {
                    next.unshift([item.uuid, size(item), Math.floor(seconds)]);
                } else if (next.length === rows.length) {
                    return;
                }
                storage.setItem(key, JSON.stringify(next.slice(0, positionLimit)));
            }
        };
    }

    function playbackStart(cue, saved, duration) {
        // A subtitle hit at exactly 0 must also override the saved position.
        const cueTime = typeof cue === 'string' && cue.trim() ? Number(cue) : cue;
        if (Number.isFinite(cueTime) && cueTime >= 0) {
            const limit = Number.isFinite(duration) ? Math.max(0, duration - 0.1) : Infinity;
            return {seconds: Math.min(cueTime, limit), resumed: false};
        }
        const resume = Number.isFinite(saved) && Number.isFinite(duration) && saved >= 5 && saved < duration - 5;
        return {seconds: resume ? saved : 0, resumed: resume};
    }

    function playbackTime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor(seconds / 60) % 60;
        const pad = value => String(value).padStart(2, '0');
        return (hours ? hours + ':' + pad(minutes) : minutes) + ':' + pad(Math.floor(seconds) % 60);
    }

    function playbackControls(dialog, media, item, t, cue) {
        const controls = dialog.querySelector('.preview-controls');
        const remember = controls.querySelector('input');
        const rate = controls.querySelector('select');
        const message = dialog.querySelector('.preview-notice');
        const restart = message.querySelector('button');
        let store;
        let ready = false;
        let savedAt = 0;

        function notice(text, canRestart = false) {
            message.querySelector('span').textContent = text;
            restart.hidden = !canRestart;
            message.hidden = !text;
        }

        function useStorage(action) {
            try {
                return action();
            } catch {
                // Local storage may be denied or full. Playback must remain usable.
                notice(t('preview.storage_error'));
                try { remember.checked = store.enabled(); } catch { remember.disabled = true; }
                return null;
            }
        }

        useStorage(() => {
            store = playbackStore(document.body.dataset.previewScope, window.localStorage);
            if (!store || typeof item.uuid !== 'string' || !libraryId.test(item.uuid)) {
                remember.parentElement.hidden = true;
                return;
            }
            remember.checked = store.enabled();
        });

        function save() {
            if (!ready || !remember.checked || remember.disabled || media.error) return;
            savedAt = Date.now();
            useStorage(() => store.save(item, media.currentTime, media.duration));
        }

        remember.addEventListener('change', () => {
            useStorage(() => {
                store.enable(remember.checked);
                notice(remember.checked ? t('preview.remember_info') : t('preview.cleared'));
                if (remember.checked) save();
            });
        });

        function syncPreference(event) {
            if (store && !media.error && (event.key === store.key || event.key === null)) {
                useStorage(() => {
                    remember.checked = store.enabled();
                    if (!remember.checked) notice('');
                });
            }
        }

        media.addEventListener('loadedmetadata', () => {
            const saved = remember.checked ? useStorage(() => store.get(item)) : 0;
            const start = playbackStart(cue, saved, media.duration);
            if (start.seconds || cue != null) media.currentTime = start.seconds;
            if (start.resumed) notice(t('preview.resumed', {time: playbackTime(start.seconds)}), true);
            ready = true;
            savedAt = Date.now();
            controls.querySelectorAll('button').forEach(button => { button.disabled = false; });
        }, {once: true});

        restart.addEventListener('click', () => {
            media.currentTime = 0;
            media.focus();
            notice('');
            save();
            // If the browser blocks playback the native play control remains available.
            media.play().catch(() => {});
        });
        controls.querySelectorAll('[data-seek]').forEach(button => {
            button.addEventListener('click', () => {
                const target = Math.max(0, media.currentTime + Number(button.dataset.seek));
                media.currentTime = Number.isFinite(media.duration) ? Math.min(media.duration, target) : target;
            });
        });
        rate.addEventListener('change', () => { media.playbackRate = Number(rate.value); });
        media.addEventListener('ratechange', () => {
            const value = String(media.playbackRate);
            if (!Array.from(rate.options).some(option => option.value === value)) {
                rate.add(new Option(value + '×', value));
            }
            rate.value = value;
        });

        media.addEventListener('timeupdate', () => {
            if (remember.checked && Date.now() - savedAt >= 15000) save();
        });
        media.addEventListener('playing', () => dialog.classList.add('is-playing'));
        media.addEventListener('waiting', () => dialog.classList.remove('is-playing'));
        media.addEventListener('pause', () => {
            dialog.classList.remove('is-playing');
            save();
        });
        media.addEventListener('ended', () => {
            save();
            if (!restart.hidden) notice('');
        });
        media.addEventListener('error', () => {
            if (!dialog.open) return;
            controls.hidden = true;
            media.parentElement.hidden = true;
            dialog.classList.add('preview-failed');
            notice(t('preview.failed'));
            message.appendChild(dialog.querySelector('.preview-download'));
        });

        function saveIfHidden() {
            if (document.hidden) save();
        }
        window.addEventListener('storage', syncPreference);
        window.addEventListener('pagehide', save);
        document.addEventListener('visibilitychange', saveIfHidden);
        dialog.addEventListener('close', () => {
            save();
            ready = false;
            window.removeEventListener('storage', syncPreference);
            window.removeEventListener('pagehide', save);
            document.removeEventListener('visibilitychange', saveIfHidden);
        }, {once: true});
    }

    function openPreview(item, t, startSeconds) {
        if (!item || !item.uuid || !item.file_exists || !['video', 'audio'].includes(item.download_type)) {
            return false;
        }
        closePreview();
        const previousFocus = document.activeElement;
        const dialog = document.createElement('dialog');
        const audio = item.download_type === 'audio';
        const mediaTag = audio ? 'audio' : 'video';
        dialog.className = 'media-preview-dialog preview-' + mediaTag;
        dialog.setAttribute('aria-labelledby', 'media-preview-title');
        const jump = (seconds, label) => `
            <button type="button" data-seek="${seconds}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" disabled>
                <svg class="harbor-icon" viewBox="0 0 28 28" aria-hidden="true">
                    <path d="M13 4a10.5 10.5 0 1 1-8.5 6.5M16 1l-3.5 3L16 7"/>
                </svg>10
            </button>`;
        dialog.innerHTML = `
            <div class="media-preview-content">
                <header class="media-preview-header">
                    <h2 id="media-preview-title">${escapeHtml(item.title || item.filename || t('preview.media'))}</h2>
                    <a class="preview-download" href="${escapeHtml(fileHref(item, false))}" download
                       title="${escapeHtml(t('action.download_title'))}" aria-label="${escapeHtml(t('action.download_title'))}">
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#download"/></svg>
                        <span>${escapeHtml(t('action.download_title'))}</span>
                    </a>
                    <button type="button" class="media-preview-close" aria-label="${escapeHtml(t('preview.close'))}">&times;</button>
                </header>
                <div class="media-preview-player">
                    ${audio ? '<div class="preview-album" aria-hidden="true"><div class="preview-record"><span class="media-tile icon-audio"></span></div></div>' : ''}
                    <${mediaTag} controls autoplay playsinline preload="metadata"></${mediaTag}>
                </div>
                <div class="preview-controls">
                    <div class="preview-transport">
                        ${jump(-10, t('preview.back'))}
                        ${jump(10, t('preview.forward'))}
                        <select aria-label="${escapeHtml(t('preview.speed'))}" title="${escapeHtml(t('preview.speed'))}">
                            ${[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(speed =>
                                `<option value="${speed}"${speed === 1 ? ' selected' : ''}>${speed.toLocaleString(document.documentElement.lang)}×</option>`
                            ).join('')}
                        </select>
                    </div>
                    <label title="${escapeHtml(t('preview.remember_info'))}">
                        <input type="checkbox" autocomplete="off">${escapeHtml(t('preview.remember'))}
                    </label>
                </div>
                <div class="preview-notice" hidden>
                    <span role="status"></span>
                    <button type="button" hidden>${escapeHtml(t('preview.restart'))}</button>
                </div>
            </div>`;
        const media = dialog.querySelector(mediaTag);
        const close = dialog.querySelector('.media-preview-close');
        playbackControls(dialog, media, item, t, startSeconds);
        close.addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', event => {
            if (event.target === dialog) dialog.close();
        });
        dialog.addEventListener('close', () => {
            media.pause();
            media.removeAttribute('src');
            media.load();
            dialog.remove();
            if (previousFocus && document.contains(previousFocus) && !document.querySelector('.media-preview-dialog[open]')) {
                previousFocus.focus();
            }
        }, {once: true});
        document.body.appendChild(dialog);
        dialog.showModal();
        close.focus();
        media.src = fileHref(item, true);
        return true;
    }

    function deliveryProgress(data) {
        if (!data || !['downloading', 'downloading_file', 'merging'].includes(data.status)) return null;
        const number = Number(data.progress);
        return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : 0;
    }

    function mergeTransfer(active, stats) {
        if (!active || !stats || active.status === 'canceling') return null;
        if (stats.job_id && stats.job_id !== (active.job_id || active.uuid)) return null;
        return { ...active, ...stats };
    }

    function deliveryReadout(data, locale) {
        const progress = deliveryProgress(data);
        if (progress === null) return null;
        const phase = data.phase || data.status;
        const statusKey = {
            video: 'activity.downloading_video',
            audio: 'activity.downloading_audio',
            subtitle: 'activity.downloading_subtitle',
            merging: 'history.status_merging',
            processing: 'activity.processing',
            saving: 'activity.saving'
        }[phase] || 'history.status_downloading';
        const finishing = ['merging', 'processing', 'saving'].includes(phase);
        const partial = data.progress_scope === 'transfer';
        // A known size for just one stream isn't a percentage of the whole item.
        const indeterminate = partial || !!data.progress_indeterminate;
        const percent = indeterminate ? null : Math.min(99, progress);
        const approximate = data.total_is_estimate ? '≈' : '';
        const amount = percent === null ? '' : approximate +
            percent.toLocaleString(locale || 'en', {maximumFractionDigits: 1});
        let bytes = '';
        if (Number.isFinite(data.downloaded_bytes)) {
            bytes = formatBytes(data.downloaded_bytes, locale, true);
            if (data.total_bytes > 0) bytes += ' / ' + approximate + formatBytes(data.total_bytes, locale, true);
        }
        return {
            statusKey, indeterminate, percent, amount, bytes,
            sizeHint: !finishing && bytes && indeterminate ?
                (partial && data.total_bytes > 0 ? 'activity.stream_size' : 'activity.total_unknown') : '',
            speed: finishing ? '' : data.speed || '',
            eta: finishing ? '' : data.eta || ''
        };
    }

    // Filter the courier's position twice. The first pass softens bursts from
    // the downloader, the second carries the current pace into the next update.
    // The progress fill travels with the courier. Readouts stay exact.
    function deliveryWalker(lane, fill) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let job = null;
        let target = 0;
        let lead = 0;
        let position = 0;
        let lastTime;
        let frame = null;

        function paint() {
            lane.style.transform = `translateX(${position}%)`;
            fill.style.transform = `translateX(${position - 100}%)`;
        }

        function settle() {
            if (frame !== null) window.cancelAnimationFrame(frame);
            frame = null;
            position = lead = target;
            paint();
            lane.classList.remove('is-moving');
        }

        function advance(now) {
            // A suspended tab should return at the latest reported position.
            if (now - lastTime > 500) {
                settle();
                return;
            }
            // Exact time-based decay keeps the same pace on 60 and 120 Hz
            // screens. Allow more time for a large jump than a one-percent tick.
            const gap = Math.abs(target - position);
            const responseMs = Math.min(250, 100 + 5 * gap);
            const elapsed = Math.max(0, now - lastTime) / responseMs;
            const decay = Math.exp(-elapsed);
            position = target + (position - target + (lead - target) * elapsed) * decay;
            lead = target + (lead - target) * decay;
            lastTime = now;
            if (Math.abs(target - position) < 0.02 && Math.abs(target - lead) < 0.02) {
                position = lead = target;
                paint();
                frame = null;
                return;
            }
            paint();
            frame = window.requestAnimationFrame(advance);
        }

        // Finish the current step before resting. A new sample in the
        // meantime lets the same pair of foot animations run uninterrupted.
        lane.addEventListener('animationiteration', event => {
            if (event.animationName === 'courier-step' && frame === null) {
                lane.classList.remove('is-moving');
            }
        });
        if (reduced.addEventListener) reduced.addEventListener('change', settle);
        else reduced.addListener(settle);
        return function move(jobId, percent, paused, indeterminate = false) {
            const newJob = job !== jobId;
            job = jobId;
            // Keep the last reliable position while the total is unknown.
            if (indeterminate && !newJob) {
                if (paused) settle();
                return;
            }
            target = percent ?? 0;
            // A new track or playlist entry can restart progress under the
            // same job ID. Start there without walking backwards.
            if (newJob || percent === null || target < position || paused || reduced.matches) {
                settle();
            } else if (frame === null && target !== position) {
                lastTime = window.performance.now();
                lane.classList.add('is-moving');
                frame = window.requestAnimationFrame(advance);
            }
        };
    }

    // The worker emits one completion per output in a contiguous batch. Only
    // retain the current batch, so a long-lived dashboard doesn't log every job.
    function deliveryCounter() {
        let lastJob;
        const outputs = new Set();
        return function(item) {
            if (item.status !== 'completed' || item.file_exists === false || !item.uuid) return 0;
            const job = item.job_id || item.uuid;
            if (job !== lastJob) {
                lastJob = job;
                outputs.clear();
            }
            if (outputs.has(item.uuid)) return 0;
            outputs.add(item.uuid);
            return outputs.size;
        };
    }

    return { escapeHtml, formatBytes, safeThumbnailUrl, fileHref, openPreview, closePreview, trapFocus,
        playbackStart, playbackStore, playbackTime,
        deliveryProgress, deliveryReadout, mergeTransfer, deliveryWalker, deliveryCounter };
});
