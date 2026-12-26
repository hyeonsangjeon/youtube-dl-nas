(function() {
    'use strict';

    const form = document.querySelector('.form-signin');
    const password = form.elements.myPw;
    const name = form.elements.device_name;
    const reveal = form.querySelector('.signin-reveal');
    const caps = document.getElementById('caps-lock');
    const feedback = form.querySelector('.signin-feedback');
    const message = feedback.querySelector('p');
    const submit = document.getElementById('loginBtn');
    const label = submit.querySelector('span');
    const action = label.textContent;

    if (name && !name.value && window.suggestDeviceName) {
        name.value = window.suggestDeviceName();
    }

    function showPassword(visible) {
        password.type = visible ? 'text' : 'password';
        reveal.title = visible ? reveal.dataset.hide : reveal.dataset.show;
        reveal.setAttribute('aria-label', reveal.title);
    }

    reveal.hidden = false;
    showPassword(false);
    reveal.addEventListener('click', () => showPassword(password.type === 'password'));
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) showPassword(false);
    });
    function showCapsLock(event) {
        const warning = event.getModifierState('CapsLock') ? caps.dataset.message : '';
        if (caps.textContent !== warning) caps.textContent = warning;
    }
    password.addEventListener('keydown', showCapsLock);
    password.addEventListener('keyup', showCapsLock);
    password.addEventListener('blur', () => { caps.textContent = ''; });

    // Keep native form validation and autofill, with an inline message in the chosen language.
    form.addEventListener('invalid', event => {
        const field = event.target;
        const error = document.getElementById(field.id + '-error');
        if (!error) return;
        event.preventDefault();
        error.textContent = field.dataset.invalid || field.placeholder;
        field.setAttribute('aria-invalid', 'true');
        if (field === form.querySelector('input:invalid')) field.focus();
    }, true);
    form.addEventListener('input', event => {
        const field = event.target;
        if (field.hasAttribute('aria-invalid')) {
            document.getElementById(field.id + '-error').textContent = '';
            field.removeAttribute('aria-invalid');
        }
    });

    function setBusy(busy) {
        submit.disabled = busy;
        submit.setAttribute('aria-busy', String(busy));
        label.textContent = busy ? submit.dataset.busy : action;
    }

    form.addEventListener('submit', event => {
        // For a registered browser the key helper signs first, then resubmits.
        if (event.defaultPrevented) return;
        showPassword(false);
        setBusy(true);
    });
    form.addEventListener('device-key-error', () => {
        setBusy(false);
        showPassword(false);
        message.textContent = form.dataset.deviceError;
        const pairAgain = feedback.querySelector('a');
        if (pairAgain) pairAgain.hidden = false;
        feedback.hidden = false;
        feedback.focus();
    });

    // Show the remaining server-side delay even after a phone sleeps mid-countdown.
    const retryUntil = Date.now() + Number(submit.dataset.retry) * 1000;
    let retryTimer;
    function countdown() {
        clearTimeout(retryTimer);
        const seconds = Math.ceil((retryUntil - Date.now()) / 1000);
        submit.disabled = seconds > 0;
        if (!submit.disabled) {
            feedback.hidden = true;
            feedback.setAttribute('role', 'alert');
            return;
        }
        message.textContent = feedback.dataset.countdown.replace('{seconds}', seconds);
        retryTimer = setTimeout(countdown, 1000);
    }

    window.addEventListener('pageshow', event => {
        if (event.persisted) {
            showPassword(false);
            password.value = '';
            if (form.elements.device_code) form.elements.device_code.value = '';
            setBusy(false);
        }
        if (feedback.getAttribute('role') === 'timer') countdown();
        if (!feedback.hidden) {
            feedback.focus();
        } else if (!event.persisted && window.matchMedia('(pointer: fine)').matches) {
            form.elements.id.focus({preventScroll: true});
        }
    });
})();
