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
        const dialog = document.querySelector('.media-preview-dialog');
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

    function openPreview(item, t, startSeconds) {
        if (!item || !item.uuid || !item.file_exists || !['video', 'audio'].includes(item.download_type)) {
            return false;
        }
        closePreview();
        const previousFocus = document.activeElement;
        const dialog = document.createElement('dialog');
        dialog.className = 'media-preview-dialog';
        dialog.setAttribute('aria-labelledby', 'media-preview-title');
        const mediaTag = item.download_type === 'audio' ? 'audio' : 'video';
        dialog.innerHTML = `
            <div class="media-preview-content">
                <header class="media-preview-header">
                    <h2 id="media-preview-title">${escapeHtml(item.title || item.filename || t('preview.media'))}</h2>
                    <button type="button" class="media-preview-close" aria-label="${escapeHtml(t('preview.close'))}">&times;</button>
                </header>
                <div class="media-preview-player">
                    <${mediaTag} controls autoplay playsinline preload="metadata" src="${escapeHtml(fileHref(item, true))}"></${mediaTag}>
                </div>
            </div>`;
        dialog.querySelector('button').addEventListener('click', function() { dialog.close(); });
        dialog.addEventListener('click', function(event) {
            if (event.target === dialog) {
                dialog.close();
            }
        });
        dialog.addEventListener('close', function() {
            const media = dialog.querySelector(mediaTag);
            media.pause();
            media.removeAttribute('src');
            media.load();
            dialog.remove();
            if (previousFocus && document.contains(previousFocus)) {
                previousFocus.focus();
            }
        }, { once: true });
        document.body.appendChild(dialog);
        const start = Number(startSeconds);
        if (Number.isFinite(start) && start > 0) {
            dialog.querySelector(mediaTag).addEventListener('loadedmetadata', function() {
                this.currentTime = Number.isFinite(this.duration) ? Math.min(start, Math.max(0, this.duration - 0.1)) : start;
            }, { once: true });
        }
        dialog.showModal();
        dialog.querySelector('button').focus();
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
        deliveryProgress, deliveryReadout, mergeTransfer, deliveryWalker, deliveryCounter };
});
