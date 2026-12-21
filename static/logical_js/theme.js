// Resolve the browser preference before the first paint, including at sign-in.
(function() {
    'use strict';
    const key = 'youtube-dl-nas.theme';
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const tint = document.querySelector('meta[name="theme-color"]');
    const day = tint.content;
    let preference = 'system';
    let selector;

    function apply() {
        const dark = preference === 'dark' || (preference === 'system' && system.matches);
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
        tint.content = dark ? '#0b1825' : day;
        if (selector) {
            selector.value = preference;
            selector.title = selector.labels[0].querySelector('span').textContent + ' · ' +
                selector.selectedOptions[0].textContent;
        }
    }

    function restore() {
        try {
            const value = localStorage.getItem(key);
            preference = value === 'light' || value === 'dark' ? value : 'system';
        } catch {
            // Storage may be blocked. Keep the preference for the current page.
        }
        apply();
    }

    restore();
    system.addEventListener('change', apply);
    window.addEventListener('storage', event => {
        if (event.key === key || event.key === null) restore();
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) restore();
    });
    document.addEventListener('DOMContentLoaded', () => {
        selector = document.getElementById('theme-selector');
        apply();
        selector.labels[0].hidden = false;
        selector.addEventListener('change', () => {
            preference = selector.value;
            apply();
            try {
                localStorage.setItem(key, preference);
            } catch {
                // The selected colors still work without storage.
            }
        });
    });
})();
