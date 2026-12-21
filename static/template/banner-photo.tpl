% scenes = [('harbor', t('banner.harbor')), ('forest', t('banner.forest')), ('rooftop', t('banner.rooftop')), ('moon', t('banner.moon'))]
<div class="banner-tools" hidden>
    <div class="banner-scene-switch" role="group" aria-label="{{t('banner.scenes')}}">
    % for index, (theme, label) in enumerate(scenes, 1):
        <button type="button" data-theme="{{theme}}" title="{{index}}. {{label}}"
                aria-label="{{index}}. {{label}}" aria-pressed="false">{{index}}</button>
    % end
    </div>
    <button type="button" class="banner-photo-trigger" title="{{t('banner.edit')}}" aria-label="{{t('banner.edit')}}"
            aria-haspopup="dialog" aria-controls="banner-photo-dialog">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/>
            <circle cx="12" cy="13" r="4"/>
        </svg>
    </button>
</div>
<dialog id="banner-photo-dialog" class="banner-photo-dialog" aria-labelledby="banner-photo-title" aria-describedby="banner-photo-note">
    <div class="banner-photo-heading">
        <h2 id="banner-photo-title">{{t('banner.edit')}}</h2>
        <button type="button" class="banner-photo-close" aria-label="{{t('common.close')}}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18"/>
            </svg>
        </button>
    </div>
    <p id="banner-photo-note">{{t('banner.local')}}</p>
    <div class="banner-photo-preview" role="img" aria-label="{{t('banner.preview')}}"></div>
    <div class="banner-photo-crop" hidden>
        <label for="banner-photo-position"></label>
        <output for="banner-photo-position"></output>
        <input type="range" id="banner-photo-position" min="0" max="100" value="50">
    </div>
    <p id="banner-photo-hint">{{t('banner.scenes_hint')}}</p>
    <div class="banner-photo-themes" role="group" aria-label="{{t('banner.scenes')}}" aria-describedby="banner-photo-hint">
    % for index, (theme, label) in enumerate(scenes, 1):
        <button type="button" data-theme="{{theme}}" title="{{index}}. {{label}}"
                aria-label="{{index}}. {{label}}" aria-pressed="false">
            <img src="/youtube-dl/static/images/{{theme}}.webp" alt="" loading="lazy">
            <span class="banner-photo-number">{{index}}</span>
            <span class="banner-photo-name">{{label}}</span>
        </button>
    % end
    </div>
    <input type="file" id="banner-photo-file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="{{t('banner.choose')}}" hidden>
    <div class="banner-photo-options">
        <button type="button" class="banner-photo-choose" aria-describedby="banner-photo-formats" autofocus>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="3"/>
                <circle cx="8.5" cy="9" r="1.5"/>
                <path d="m5 19 5-5 2.5 2.5L17 12l4 4"/>
            </svg>
            {{t('banner.choose')}}
        </button>
        <p id="banner-photo-formats">{{t('banner.formats')}}</p>
    </div>
    <p class="banner-photo-error" role="alert"></p>
    <div class="banner-photo-actions">
        <button type="button" class="banner-photo-cancel">{{t('common.cancel')}}</button>
        <button type="button" class="banner-photo-save" hidden>{{t('workspace.save_changes')}}</button>
    </div>
</dialog>
