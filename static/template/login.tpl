<!DOCTYPE html>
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
    <title>{{t('login.title')}}</title>
    <link href="/youtube-dl/static/css/bootstrap.min.css" rel="stylesheet">
    <link href="/youtube-dl/static/css/harbor-base.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/signin.css?v={{app_version}}-harbor" rel="stylesheet">
    <link href="/youtube-dl/static/css/theme.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/mobile.css?v={{app_version}}" rel="stylesheet">
</head>
<body class="access-page">
    <div class="access-shell">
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
        <main class="access-panel signin-panel">
            <form action="/login" class="form-signin" method="POST">
                <input type="hidden" name="next" value="{{next_path}}">
                <h1>{{t('login.heading')}}</h1>
                <label class="signin-field" for="id">
                    {{t('login.id')}}
                    <span>
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#user"/></svg>
                        <input type="text" id="id" name="id" autocomplete="username" autocapitalize="none"
                               spellcheck="false" placeholder="{{t('login.id_placeholder')}}" required autofocus>
                    </span>
                </label>
                <label class="signin-field" for="myPw">
                    {{t('login.password')}}
                    <span>
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#lock"/></svg>
                        <input type="password" id="myPw" name="myPw" autocomplete="current-password"
                               placeholder="{{t('login.password_placeholder')}}" required>
                    </span>
                </label>
                % if msg_key:
                    <p class="access-error" role="alert">{{t(msg_key, **msg_params)}}</p>
                % end
                <button type="submit" class="access-action" id="loginBtn">
                    {{t('login.submit')}}
                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#arrow-right"/></svg>
                </button>
            </form>
            <div class="signin-scene" aria-hidden="true"></div>
        </main>
        <footer class="access-version">{{t('common.version', version=app_version)}}</footer>
    </div>
</body>
</html>
