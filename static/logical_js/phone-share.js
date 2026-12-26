(function() {
    'use strict';

    // The address bar fragment is local to the browser. Remove it before sending
    // the link in a same-origin form body. This route can only prefill the editor.
    const review = document.getElementById('review-link');
    if (review) {
        const fragment = location.hash.slice(1);
        history.replaceState(null, '', location.pathname);
        try {
            if (fragment.length <= 32768) {
                const input = decodeURIComponent(fragment).trim();
                const found = input.match(/https?:\/\/[^\s<>"]+/i);
                if (found && !new URL(found[0]).username) review.elements.text.value = found[0].split('#')[0];
            }
        } catch (_) { /* The dashboard handles an empty or malformed share. */ }
        review.submit();
        return;
    }

    const setup = document.getElementById('phone-share');
    if (!setup) return;
    const platform = document.getElementById('phone-os');
    const address = document.getElementById('phone-address');
    const copy = document.getElementById('phone-copy');
    const catalog = window.YDLNAS_I18N;
    function selectPlatform() {
        const apple = platform.value === 'apple';
        document.getElementById('phone-apple').hidden = !apple;
        document.getElementById('phone-android').hidden = apple;
        address.value = location.origin;
        copy.textContent = catalog['workspace.copy'];
    }
    platform.value = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'apple' : 'android';
    platform.addEventListener('change', selectPlatform);
    selectPlatform();
    copy.addEventListener('click', async function() {
        try {
            await navigator.clipboard.writeText(address.value);
            copy.textContent = catalog['phone.copied'];
        } catch (_) {
            address.focus();
            address.select();
            copy.textContent = catalog['phone.selected'];
        }
    });
})();
