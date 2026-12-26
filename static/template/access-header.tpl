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
