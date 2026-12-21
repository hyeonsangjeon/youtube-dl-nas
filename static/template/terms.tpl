<!DOCTYPE html>
<html lang="{{locale}}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#fcfaf7">
    <script src="/youtube-dl/static/logical_js/theme.js?v={{app_version}}"></script>
    <title>{{t('terms.title')}}</title>
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="icon" type="image/png" sizes="32x32" href="/youtube-dl/static/pwa/favicon-32.png?v={{app_version}}">
    <link rel="apple-touch-icon" sizes="180x180" href="/youtube-dl/static/pwa/apple-touch-icon.png?v={{app_version}}">
    <link href="/youtube-dl/static/css/bootstrap.min.css" rel="stylesheet">
    <link href="/youtube-dl/static/css/harbor-base.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/signin.css?v={{app_version}}-harbor" rel="stylesheet">
    <link href="/youtube-dl/static/css/theme.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/mobile.css?v={{app_version}}" rel="stylesheet">
</head>
<body class="access-page">
    <div class="access-shell terms-shell">
        <header class="access-header">
            <div class="access-brand">
                <img src="/youtube-dl/static/pwa/icon-192.png?v={{app_version}}" width="42" height="42" alt="Popo">
                youtube-dl NAS
            </div>
            % include('static/template/theme-picker.tpl')
            <form class="access-language" action="/locale" method="POST">
                <input type="hidden" name="next" value="{{locale_next}}">
                <label for="locale-selector" class="sr-only">{{t('common.language')}}</label>
                <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#globe"/></svg>
                <select id="locale-selector" name="locale" onchange="this.form.submit()">
                % for locale_code, locale_name in locale_options:
                    <option value="{{locale_code}}"{{!' selected' if locale_code == locale else ''}}>{{locale_name}}</option>
                % end
                </select>
            </form>
        </header>
        <main class="access-panel">
            <h1 class="terms-heading">{{t('terms.heading')}}</h1>
            <div class="terms-content">
                <p>{{t('terms.intro')}}</p>
                <section class="terms-notice">
                    <h2>{{t('terms.notice_heading')}}</h2>
                    <p>{{t('terms.notice_personal')}}</p>
                    <p>{{t('terms.notice_copyright')}}</p>
                    <p>{{t('terms.notice_exceptions')}}</p>
                    <p>{{t('terms.notice_liability')}}</p>
                    <p>{{t('terms.ytdlp_license_prefix')}}
                        <a href="https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE" target="_blank" rel="noopener noreferrer">{{t('terms.public_domain')}}</a>.
                    </p>
                </section>
                <p><strong>{{t('terms.acknowledge')}}</strong></p>
                <ol>
                    <li>{{t('terms.item_1')}}</li>
                    <li>{{t('terms.item_2')}}</li>
                    <li>{{t('terms.item_3')}}</li>
                    <li>{{t('terms.item_4')}}</li>
                    <li>{{t('terms.item_5')}}</li>
                    <li>{{t('terms.item_6')}}</li>
                    <li>{{t('terms.item_7')}}</li>
                </ol>
                <p class="terms-updated">{{t('terms.last_updated')}}</p>
                <form class="terms-agreement" action="/accept-terms" method="POST"
                      data-next="{{next_path_json}}" data-failed="{{t('terms.accept_failed')}}" data-network="{{t('terms.network_error')}}">
                    <label for="termsCheckbox">
                        <input type="checkbox" id="termsCheckbox" required>
                        {{t('terms.agree')}}
                    </label>
                    <p class="access-error" role="alert"></p>
                    <button type="submit" class="access-action" id="agreeBtn" disabled>
                        {{t('terms.continue')}}
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#arrow-right"/></svg>
                    </button>
                </form>
            </div>
        </main>
    </div>
    <script>
        const agreement = document.querySelector('.terms-agreement');
        const consent = document.getElementById('termsCheckbox');
        const submit = document.getElementById('agreeBtn');
        const message = agreement.querySelector('.access-error');

        function syncConsent() {
            submit.disabled = !consent.checked;
        }

        window.addEventListener('pageshow', syncConsent);
        consent.addEventListener('change', syncConsent);
        agreement.addEventListener('submit', async function(event) {
            event.preventDefault();
            if (!consent.checked || submit.disabled) return;
            consent.disabled = submit.disabled = true;
            message.textContent = '';
            try {
                const response = await fetch(agreement.action, { method: 'POST' });
                const result = await response.json();
                if (response.ok && result.success) {
                    location.assign('/?next=' + encodeURIComponent(JSON.parse(agreement.dataset.next)));
                    return;
                }
                message.textContent = result.msg || agreement.dataset.failed;
            } catch {
                message.textContent = agreement.dataset.network;
            } finally {
                consent.disabled = false;
                syncConsent();
            }
        });
    </script>
</body>
</html>
