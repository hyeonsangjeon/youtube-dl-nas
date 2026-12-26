// Keep a non-exportable signing key in this browser profile, separate from cookies.
// Browsers on a plain HTTP LAN cannot use Web Crypto. They register a cookie only.
(function() {
    'use strict';

    function keyStore(writePair) {
        return new Promise(function(resolve, reject) {
            const open = indexedDB.open('ydlnas-device', 1);
            open.onupgradeneeded = () => open.result.createObjectStore('keys');
            open.onerror = open.onblocked = () => reject(new Error('device_key_error'));
            open.onsuccess = function() {
                const db = open.result;
                try {
                    const tx = db.transaction('keys', writePair ? 'readwrite' : 'readonly');
                    const store = tx.objectStore('keys');
                    // Two tabs may try to enroll. Keep the first pair committed for this origin.
                    const read = store.get('identity');
                    read.onsuccess = function() {
                        if (writePair && !read.result) store.put(writePair, 'identity');
                    };
                    tx.oncomplete = () => resolve(read.result || writePair);
                    tx.onabort = () => reject(new Error('device_key_error'));
                } catch (error) {
                    reject(error);
                } finally {
                    db.close();
                }
            };
        });
    }

    function encode(buffer) {
        return btoa(String.fromCharCode(...new Uint8Array(buffer)));
    }

    async function publicKey(pair) {
        return encode(await crypto.subtle.exportKey('raw', pair.publicKey));
    }

    async function create() {
        if (location.protocol === 'http:' && !window.isSecureContext) return '';
        let pair = await keyStore();
        if (!pair) {
            pair = await keyStore(await crypto.subtle.generateKey(
                {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign', 'verify']
            ));
        }
        return publicKey(pair);
    }

    async function prove(expectedKey, challenge) {
        if (!expectedKey) return '';
        const pair = await keyStore();
        if (!pair || !challenge || await publicKey(pair) !== expectedKey) throw new Error('device_key_error');
        const message = new TextEncoder().encode('youtube-dl-nas:device:' + challenge);
        return encode(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, pair.privateKey, message));
    }

    window.DeviceKeys = {create, prove};

    const form = document.querySelector('form[data-device-mode="true"]');
    if (!form) {
        // A policy change closes old sockets. Let the browser receive any replacement
        // session first. An offline or restarting NAS must never cause a sign-out.
        let timer;
        function checkSession() {
            clearTimeout(timer);
            timer = setTimeout(async function() {
                const controller = new AbortController();
                const limit = setTimeout(() => controller.abort(), 4000);
                try {
                    const response = await fetch('/youtube-dl/api/v1/session', {
                        cache: 'no-store', signal: controller.signal
                    });
                    if (response.ok && (await response.json()).authenticated === false) {
                        location.replace('/?next=' + encodeURIComponent(location.pathname + location.search));
                    }
                } catch (_) { /* retry on the next poll, reconnect or tab activation */ }
                finally { clearTimeout(limit); }
            }, 600);
        }
        window.addEventListener('ydlnas:check-session', checkSession);
        window.addEventListener('pageshow', event => { if (event.persisted) checkSession(); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSession(); });
        return;
    }
    const data = form.dataset;
    const enroll = data.deviceEnroll === 'true';
    if (!enroll && !data.deviceKey) return;

    function hidden(name, value) {
        let input = form.elements.namedItem(name);
        if (!input) {
            input = document.createElement('input');
            input.type = 'hidden';
            input.name = name;
            form.appendChild(input);
        }
        input.value = value;
    }

    let ready = false;
    let busy = false;
    form.addEventListener('submit', async function(event) {
        if (ready || event.defaultPrevented) return;
        event.preventDefault();
        if (busy) return;
        busy = true;
        try {
            if (enroll) {
                hidden('public_key', await create());
            } else {
                hidden('device_challenge', data.deviceChallenge);
                hidden('device_signature', await prove(data.deviceKey, data.deviceChallenge));
            }
            ready = true;
            form.requestSubmit();
        } catch (_) {
            form.dispatchEvent(new CustomEvent('device-key-error', {bubbles: true}));
        } finally {
            ready = false;
            busy = false;
        }
    });
})();
