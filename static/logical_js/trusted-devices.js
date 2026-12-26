(function() {
    'use strict';

    // Confirm both the returned cookie and the browser's ability to sign before
    // changing the sign-in policy. Retrying starts a fresh enrollment.
    async function enroll(request, keys, name, password) {
        let publicKey, signature;
        try {
            publicKey = await keys.create();
        } catch {
            throw new Error('device_key_error');
        }
        const registration = await request({action: 'register', name, password, public_key: publicKey});
        const proof = await request();
        if (!proof.current_id || proof.current_id !== registration.current_id) {
            throw new Error('device_required');
        }
        try {
            if (proof.device_key !== publicKey) throw new Error();
            signature = await keys.prove(publicKey, proof.device_challenge);
        } catch {
            throw new Error('device_key_error');
        }
        return request({
            action: 'enable', password,
            device_challenge: proof.device_challenge, device_signature: signature
        });
    }

    if (typeof module === 'object' && module.exports) {
        module.exports = {enroll};
        return;
    }

    const byId = id => document.getElementById('devices-' + id);
    const dialog = byId('dialog');
    if (!dialog?.showModal) {
        byId('open').hidden = true;
        return;
    }
    const form = byId('form');
    const overview = byId('overview');
    const submit = byId('submit');
    const password = byId('password');
    const name = byId('name');
    const pairing = byId('pairing');
    const code = byId('code');
    const notice = byId('notice');
    const error = byId('error');
    const dates = new Intl.DateTimeFormat(window.YDLNAS_LOCALE, {dateStyle: 'medium', timeStyle: 'short'});
    const t = (key, values) => window.YDLNAS_I18N[key].replace(/\{(\w+)\}/g, (_, word) => values[word]);
    let timer;
    let session;
    let action;
    let target;

    function reveal(show) {
        password.type = show ? 'text' : 'password';
        const button = byId('reveal');
        button.title = t(show ? 'login.hide_password' : 'login.show_password');
        button.setAttribute('aria-label', button.title);
    }

    function clearPairing() {
        clearInterval(timer);
        pairing.hidden = true;
        code.value = '';
    }

    function clear() {
        session?.abort();
        session = new AbortController();
        clearPairing();
        form.hidden = overview.hidden = byId('reload').hidden = true;
        form.inert = false;
        reveal(false);
        byId('description').textContent = '';
        name.value = password.value = notice.textContent = error.textContent = '';
        byId('list').replaceChildren();
        byId('recovery').open = false;
        action = target = null;
        dialog.scrollTop = 0;
    }

    async function request(payload, signal) {
        const controller = new AbortController();
        if (signal.aborted) throw new Error();
        const abort = () => controller.abort();
        signal.addEventListener('abort', abort);
        const timeout = setTimeout(abort, 15000);
        try {
            const response = await fetch('/youtube-dl/api/v1/devices', {
                cache: 'no-store', signal: controller.signal, redirect: 'error',
                ...(payload && {
                    method: 'POST', headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify(payload)
                })
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                const failure = new Error(data.code);
                failure.delay = Number(response.headers.get('Retry-After'));
                throw failure;
            }
            return data;
        } finally {
            clearTimeout(timeout);
            signal.removeEventListener('abort', abort);
        }
    }

    function showError(failure) {
        const key = {
            unauthorized: 'workspace.session_expired', cross_origin_request: 'server.cross_origin_request',
            invalid_password: 'devices.invalid_password', throttled: 'login.throttled',
            state_unavailable: 'devices.state_unavailable', device_name_invalid: 'devices.device_name_invalid',
            device_required: 'devices.device_required', device_conflict: 'devices.device_conflict',
            device_self: 'devices.device_conflict', device_not_found: 'devices.device_conflict',
            device_limit: 'devices.device_limit', device_key_error: 'devices.device_key_error'
        }[failure.message] || 'workspace.request_failed';
        notice.textContent = '';
        error.textContent = t(key, {seconds: failure.delay || 60});
        if (key === 'workspace.session_expired') {
            window.location.reload();
            return;
        }
        if (form.hidden || ['devices.device_conflict', 'devices.device_limit', 'workspace.request_failed'].includes(key)) {
            byId('reload').hidden = false;
        } else {
            (key === 'devices.device_name_invalid' ? name : password).focus();
        }
        error.scrollIntoView({block: 'nearest'});
    }

    function edit(next, device) {
        clear();
        action = next;
        target = device;
        const setup = action === 'enable';
        const naming = setup || action === 'rename';
        byId('action').textContent = t(setup ? 'devices.setup' : 'devices.' + action);
        byId('description').textContent = action === 'rename' ? device.name
            : t(setup ? 'devices.setup_hint' : 'devices.' + action + '_hint', {name: device?.name});
        byId('impact').hidden = !setup;
        byId('http').hidden = !setup || window.isSecureContext;
        byId('cancel').hidden = setup;
        byId('name-field').hidden = name.disabled = !naming;
        if (naming) name.value = setup ? window.suggestDeviceName?.() || '' : device.name;
        const label = {invite: 'devices.create', rename: 'workspace.save_changes', disable: 'devices.disable_submit'};
        submit.textContent = t(label[action] || 'devices.' + action);
        submit.classList.toggle('devices-danger', action === 'disable' || action === 'revoke');
        form.hidden = false;
        if (!setup) (naming ? name : password).focus();
    }

    function addRow(device, current) {
        const row = byId('item').content.firstElementChild.cloneNode(true);
        row.querySelector('bdi').textContent = device.name;
        row.querySelector('[data-action="revoke"]').hidden = current;
        row.querySelector('span').hidden = !current;
        const date = dates.format((device.last_login || device.created_at) * 1000);
        const method = t(device.key_bound ? 'devices.key' : 'devices.cookie');
        row.querySelector('p').textContent = method + ' · ' +
            t(device.last_login > device.created_at ? 'devices.last_login' : 'devices.registered', {date});
        for (const button of row.querySelectorAll('[data-action]')) {
            button.title = t(`devices.${button.dataset.action}`) + ' · ' + device.name;
            button.setAttribute('aria-label', button.title);
            button.addEventListener('click', () => edit(button.dataset.action, device));
        }
        byId('list').append(row);
    }

    function showPairing(data) {
        const {signal} = session;
        const expires = data.invite_expires_at;
        const count = data.devices.length;
        const deadline = Date.now() + (expires - data.server_time) * 1000;
        byId('code-row').hidden = !data.invite_code;
        byId('instructions').textContent = t(data.invite_code ? 'devices.instructions' : 'devices.code_hidden');
        if (data.invite_code) code.value = data.invite_code.replace(/^(\d{4})/, '$1 ');
        pairing.hidden = false;

        // Only refresh while this dialog is visible and a code can still be used.
        let nextPoll = Date.now() + 5000;
        async function tick() {
            const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            byId('countdown').textContent = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
            if (!remaining) {
                code.value = '';
                byId('code-row').hidden = true;
                byId('instructions').textContent = t('devices.code_ended');
            }
            if (document.hidden || Date.now() < nextPoll) return;
            nextPoll = Infinity;
            try {
                const updated = await request(null, signal);
                if (!signal.aborted && (updated.invite_expires_at !== expires || !updated.enabled)) {
                    render(updated, updated.devices.length > count ? 'devices.code_used' : 'devices.code_ended');
                }
            } catch (failure) {
                if (!signal.aborted && (!remaining || failure.message === 'unauthorized')) {
                    clearPairing();
                    showError(failure);
                }
            } finally {
                nextPoll = Date.now() + 5000;
            }
        }
        tick();
        timer = setInterval(tick, 1000);
    }

    function render(data, message) {
        if (data.enabled) {
            clear();
            overview.hidden = false;
            const devices = data.devices;
            byId('count').textContent = devices.length;
            const add = overview.querySelector('[data-action="invite"]');
            byId('limit').hidden = devices.length < data.limit;
            add.hidden = Boolean(data.invite_expires_at) || devices.length >= data.limit;
            const current = devices.find(device => device.id === data.current_id);
            if (current) addRow(current, true);
            for (const device of devices) if (device !== current) addRow(device, false);
            if (data.invite_expires_at) showPairing(data);
        } else {
            edit('enable');
        }
        byId('mode').textContent = t(data.enabled ? 'devices.trusted_mode' : 'devices.password_mode');
        if (message) notice.textContent = t(message);
    }

    async function load() {
        clear();
        byId('mode').textContent = '';
        notice.textContent = t('devices.loading');
        const {signal} = session;
        try {
            const data = await request(null, signal);
            if (!signal.aborted) render(data);
        } catch (failure) {
            if (!signal.aborted) showError(failure);
        }
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (form.inert || form.hidden) return;
        const {signal} = session;
        const secret = password.value;
        password.value = '';
        reveal(false);
        form.inert = true;
        notice.textContent = t('devices.saving');
        error.textContent = '';
        try {
            const data = action === 'enable'
                ? await enroll(body => request(body, signal), window.DeviceKeys, name.value.trim(), secret)
                : await request({
                    action, password: secret, id: target?.id,
                    name: action === 'rename' ? name.value.trim() : undefined
                }, signal);
            if (!signal.aborted) {
                if (action === 'enable' || action === 'disable') {
                    window.dispatchEvent(new CustomEvent('ydlnas:device-mode', {detail: {enabled: data.enabled}}));
                }
                render(data, action === 'invite' ? '' : 'devices.' + action + '_done');
                if (!code.value) byId('close').focus({preventScroll: true});
                else byId('copy').focus();
            }
        } catch (failure) {
            if (!signal.aborted) {
                form.inert = false;
                showError(failure);
            }
        }
    });

    byId('copy').addEventListener('click', async () => {
        if (!code.value) return;
        const {signal} = session;
        try {
            await navigator.clipboard.writeText(code.value.replace(/\s/g, ''));
            if (!signal.aborted) notice.textContent = t('workspace.copied');
        } catch {
            if (signal.aborted) return;
            code.focus();
            code.select();
            notice.textContent = t('workspace.copy_failed');
        }
    });
    byId('open').addEventListener('click', () => {
        dialog.showModal();
        load();
    });
    for (const button of overview.querySelectorAll('[data-action]')) {
        button.addEventListener('click', () => edit(button.dataset.action));
    }
    byId('close').addEventListener('click', () => dialog.close());
    byId('cancel').addEventListener('click', load);
    byId('reload').addEventListener('click', load);
    byId('reveal').addEventListener('click', () => reveal(password.type === 'password'));
    document.addEventListener('visibilitychange', () => { if (document.hidden) reveal(false); });
    dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
    window.addEventListener('pagehide', clear);
})();
