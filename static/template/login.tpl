<!DOCTYPE html>
% pairing = device_mode and not device_registered
% key_error = 'login.device_enroll_error' if pairing else 'login.device_key_error'
<html lang="{{locale}}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="description" content="{{t('login.meta_description')}}">
    <meta name="theme-color" content="#fcfaf7">
    <script src="/youtube-dl/static/logical_js/theme.js?v={{app_version}}"></script>
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="icon" type="image/png" sizes="32x32" href="/youtube-dl/static/pwa/favicon-32.png?v={{app_version}}">
    <link rel="apple-touch-icon" sizes="180x180" href="/youtube-dl/static/pwa/apple-touch-icon.png?v={{app_version}}">
    <title>{{t('login.pair_title') if pairing else t('login.title')}}</title>
    <link href="/youtube-dl/static/css/bootstrap.min.css" rel="stylesheet">
    <link href="/youtube-dl/static/css/harbor-base.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/signin.css?v={{app_version}}-harbor" rel="stylesheet">
    <link href="/youtube-dl/static/css/theme.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/mobile.css?v={{app_version}}" rel="stylesheet">
</head>
<body class="access-page{{' signin-pairing' if pairing else ''}}">
    <div class="access-shell">
        % include('static/template/access-header.tpl')
        <main class="access-panel signin-panel">
            <form action="/login" class="form-signin" method="POST"
                  data-device-mode="{{'true' if device_mode else 'false'}}"
                  data-device-key="{{device_key}}" data-device-challenge="{{device_challenge}}"
                  data-device-enroll="{{'true' if pairing else 'false'}}"
                  data-device-error="{{t(key_error)}}">
                <input type="hidden" name="next" value="{{next_path}}">
                <header class="signin-intro">
                    <h1>{{t('login.pair_heading') if pairing else t('login.heading')}}<svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#spark"/></svg></h1>
                    % if pairing:
                        <p>{{t('login.pair_help')}}</p>
                        <ol class="signin-steps">
                            <li>{{t('devices.open')}}</li>
                            <li>{{t('devices.invite')}}</li>
                            <li>{{t('devices.create')}}</li>
                        </ol>
                    % elif device_mode:
                        <p class="signin-registered">
                            <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#check"/></svg>
                            {{t('login.registered')}}
                        </p>
                    % else:
                        <p>{{t('login.welcome')}}</p>
                    % end
                </header>
                <div class="signin-field">
                    <label for="id">{{t('login.id')}}</label>
                    <div class="signin-entry">
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#user"/></svg>
                        <input type="text" id="id" name="id" value="{{login_id}}" autocomplete="username"
                               autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next"
                               placeholder="{{t('login.id_placeholder')}}" required aria-describedby="id-error">
                    </div>
                    <p id="id-error" class="access-error" role="alert"></p>
                </div>
                <div class="signin-field">
                    <label for="myPw">{{t('login.password')}}</label>
                    <span class="signin-caps" id="caps-lock" role="status" data-message="{{t('login.caps_lock')}}"></span>
                    <div class="signin-entry">
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#lock"/></svg>
                        <input type="password" id="myPw" name="myPw" autocomplete="current-password"
                               autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="{{'next' if pairing else 'go'}}"
                               placeholder="{{t('login.password_placeholder')}}" required aria-describedby="caps-lock myPw-error">
                        <button type="button" class="signin-reveal" aria-controls="myPw" hidden
                                aria-label="{{t('login.show_password')}}" data-show="{{t('login.show_password')}}" data-hide="{{t('login.hide_password')}}">
                            <svg class="harbor-icon" aria-hidden="true" viewBox="0 0 24 24">
                                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
                                <circle cx="12" cy="12" r="3"/>
                                <path class="signin-slash" d="M4 3l16 18"/>
                            </svg>
                        </button>
                    </div>
                    <p id="myPw-error" class="access-error" role="alert"></p>
                </div>
                % if pairing:
                    <input type="hidden" name="pair" value="1">
                    <div class="signin-field">
                        <label for="device_code">{{t('devices.code')}}</label>
                        <span class="signin-expiry" id="code-expiry">{{t('login.code_expiry')}}</span>
                        <div class="signin-entry">
                            <svg class="harbor-icon" aria-hidden="true" viewBox="0 0 24 24">
                                <path d="M10 3 6 21M18 3l-4 18M4 8h17M3 16h17"/>
                            </svg>
                            <input type="text" id="device_code" name="device_code" autocomplete="one-time-code" inputmode="numeric" enterkeyhint="go"
                                   required pattern="[ \-]*([0-9][ \-]*){8}" placeholder="0000 0000"
                                   data-invalid="{{t('login.code_invalid')}}" aria-describedby="code-expiry device_code-error">
                        </div>
                        <p id="device_code-error" class="access-error" role="alert"></p>
                    </div>
                    <div class="signin-field">
                        <label for="device_name">{{t('devices.name')}}</label>
                        <div class="signin-entry">
                            <svg class="harbor-icon" aria-hidden="true" viewBox="0 0 24 24">
                                <rect x="5" y="2" width="14" height="20" rx="3"/>
                                <path d="M10 18.5h4"/>
                            </svg>
                            <input type="text" id="device_name" name="device_name" value="{{pairing_name}}" autocomplete="off"
                                   required maxlength="48" pattern=".*\S.*" placeholder="{{t('devices.name')}}"
                                   data-invalid="{{t('login.device_name_invalid')}}" aria-describedby="device_name-error">
                        </div>
                        <p id="device_name-error" class="access-error" role="alert"></p>
                    </div>
                % end
                <div class="signin-feedback" role="{{'timer' if msg_key == 'login.throttled' else 'alert'}}"
                     data-countdown="{{t('login.throttled')}}" tabindex="-1"{{!'' if msg_key else ' hidden'}}>
                    <p class="access-error">{{t(key_error if msg_key == 'login.device_key_error' else msg_key, **msg_params) if msg_key else ''}}</p>
                    % if device_mode and device_registered:
                        <a href="{{locale_next}}&amp;pair=1"{{!'' if msg_key == 'login.device_key_error' else ' hidden'}}>{{t('login.pair_again')}}</a>
                    % end
                </div>
                <button type="submit" class="access-action" id="loginBtn"
                        data-busy="{{t('login.submitting')}}" data-retry="{{msg_params.get('seconds', 0)}}">
                    <span>{{t('login.pair_submit') if pairing else t('login.submit')}}</span>
                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#arrow-right"/></svg>
                </button>
                % if pairing:
                    <details class="signin-recovery">
                        <summary>{{t('devices.recovery')}}</summary>
                        <p>{{t('login.recovery')}}</p>
                    </details>
                % end
            </form>
            <div class="signin-scene" aria-hidden="true"></div>
        </main>
        <footer class="access-version">{{t('common.version', version=app_version)}}</footer>
    </div>
    % if pairing:
        <script src="/youtube-dl/static/logical_js/device-name.js?v={{app_version}}"></script>
    % end
    % if device_mode:
        <script src="/youtube-dl/static/logical_js/device-keys.js?v={{app_version}}"></script>
    % end
    <script src="/youtube-dl/static/logical_js/signin.js?v={{app_version}}"></script>
</body>
</html>
