<details id="phone-share" class="phone-share">
    <summary>
        <svg class="harbor-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="2" width="14" height="20" rx="3"/><path d="M11 18h2M12 14V6m-3 3 3-3 3 3"/>
        </svg>
        {{t('phone.title')}}
        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#down"/></svg>
    </summary>
    <p>{{t('phone.subtitle')}}</p>
    <div class="phone-share-grid">
        <label class="form-field">
            {{t('phone.platform')}}
            <select class="form-control admin-control" id="phone-os">
                <option value="android">Android</option>
                <option value="apple">iPhone · iPad</option>
            </select>
        </label>
        <div class="form-field">
            <label for="phone-address">{{t('phone.address')}}</label>
            <div class="phone-address">
                <input type="text" id="phone-address" class="form-control" autocomplete="off" readonly>
                <button type="button" id="phone-copy" aria-live="polite">{{t('workspace.copy')}}</button>
            </div>
        </div>
    </div>
    <div id="phone-android">
        <ol>
            <li>{{t('phone.android_import')}}</li>
            <li>{{t('phone.android_review')}}</li>
        </ol>
        <a class="phone-install" download href="/youtube-dl/mobile/android.zip">
            <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#download"/></svg>
            {{t('phone.android_download')}}
        </a>
        <small>{{t('phone.includes_address')}}</small>
    </div>
    <div id="phone-apple" hidden>
        <ol>
            <li>{{t('phone.apple_input')}}</li>
            <li>{{t('phone.apple_open')}}</li>
        </ol>
        <a class="phone-install" href="/youtube-dl/mobile/Review-on-NAS.shortcut" download>
            <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#download"/></svg>
            {{t('phone.apple_download')}}
        </a>
    </div>
    <a class="setup-guide" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
       href="https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/{{'ko.html' if locale == 'ko-KR' else ''}}">{{t('phone.guide')}} <span aria-hidden="true">↗</span></a>
</details>
