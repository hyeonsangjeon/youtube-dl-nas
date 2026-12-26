<dialog id="devices-dialog" aria-labelledby="devices-heading">
    <header class="devices-heading">
        <div>
            <h2 id="devices-heading">{{t('devices.title')}}</h2>
            <p><svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#user"/></svg>
                <bdi>{{userNm}}</bdi>
                <span id="devices-mode"></span>
            </p>
        </div>
        <button type="button" id="devices-close" aria-label="{{t('common.close')}}" autofocus>
            <svg class="harbor-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg>
        </button>
    </header>
    <div class="devices-content">
        <p id="devices-notice" role="status"></p>
        <div id="devices-overview" hidden>
            <section id="devices-pairing" aria-labelledby="devices-code-title" hidden>
                <div class="devices-row">
                    <h3 id="devices-code-title">{{t('devices.code')}}</h3>
                    <span id="devices-countdown" role="timer"></span>
                </div>
                <div id="devices-code-row" class="devices-row">
                    <input id="devices-code" type="text" readonly autocomplete="off" spellcheck="false" aria-labelledby="devices-code-title">
                    <button type="button" id="devices-copy">{{t('workspace.copy')}}</button>
                </div>
                <p id="devices-instructions"></p>
                <button type="button" data-action="cancel_invite">{{t('devices.cancel_invite')}}</button>
            </section>
            <div class="devices-row">
                <h3>{{t('devices.list')}} <span id="devices-count"></span></h3>
                <button type="button" class="devices-primary" data-action="invite">
                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#plus"/></svg>
                    {{t('devices.invite')}}
                </button>
            </div>
            <p id="devices-limit" hidden>{{t('devices.device_limit')}}</p>
            <ul id="devices-list"></ul>
            <button type="button" data-action="disable">{{t('devices.disable')}}</button>
        </div>
        <form id="devices-form" method="post" hidden aria-labelledby="devices-action">
            <h3 id="devices-action"></h3>
            <p id="devices-description"></p>
            <p id="devices-impact" hidden>{{t('devices.impact')}}</p>
            <p id="devices-http" hidden>{{t('devices.http')}}</p>
            <label id="devices-name-field">
                {{t('devices.name')}}
                <input id="devices-name" type="text" maxlength="48" autocomplete="off" spellcheck="false" required>
            </label>
            <input type="text" autocomplete="username" value="{{userNm}}" hidden readonly>
            <label for="devices-password">{{t('login.password')}}</label>
            <div class="devices-password-wrap">
                <input id="devices-password" type="password" autocomplete="current-password"
                       autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" required>
                <button type="button" id="devices-reveal" aria-controls="devices-password" aria-label="{{t('login.show_password')}}">
                    <svg class="harbor-icon" aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
                        <circle cx="12" cy="12" r="3"/>
                        <path class="devices-slash" d="M4 3l16 18"/>
                    </svg>
                </button>
            </div>
            <div class="devices-row">
                <button type="button" id="devices-cancel">{{t('common.cancel')}}</button>
                <button type="submit" id="devices-submit" class="devices-primary"></button>
            </div>
        </form>
        <p id="devices-error" role="alert"></p>
        <button type="button" id="devices-reload" hidden>{{t('history.refresh')}}</button>
        <details id="devices-recovery">
            <summary>{{t('devices.recovery')}}</summary>
            <p>{{t('devices.cookies')}}</p>
            <p>{{t('devices.reset')}}</p>
            <code>docker exec youtube-dl-nas python trusted_devices.py reset</code>
            <a class="setup-guide" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
               href="https://hyeonsangjeon.github.io/youtube-dl-nas/dashboard/{{'ko.html' if locale == 'ko-KR' else ''}}#trusted-devices">{{t('devices.guide')}} <span aria-hidden="true">↗</span></a>
        </details>
    </div>
    <template id="devices-item">
        <li class="devices-row">
            <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#lock"/></svg>
            <div>
                <strong><bdi></bdi> <span>{{t('devices.current')}}</span></strong>
                <p></p>
            </div>
            <button type="button" data-action="rename">
                <svg class="harbor-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m4 15-1 6 6-1L21 8l-5-5zM13 6l5 5"/>
                </svg>
            </button>
            <button type="button" data-action="revoke">
                <svg class="harbor-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>
                </svg>
            </button>
        </li>
    </template>
</dialog>
