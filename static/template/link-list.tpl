<dialog id="link-list" aria-labelledby="link-list-title" aria-describedby="link-list-hint">
    <div class="link-list-heading">
        <div class="media-stack" aria-hidden="true">
            <span class="media-tile icon-audio"></span>
            <span class="media-tile icon-video"></span>
            <span class="media-tile icon-subtitle"></span>
        </div>
        <h2 id="link-list-title">{{t('links.heading')}}</h2>
        <button id="link-list-close" type="button" aria-label="{{t('common.close')}}">
            <svg class="harbor-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>
        </button>
    </div>
    <div class="link-list-body">
        <details id="link-list-editor" open>
            <summary>{{t('links.editor')}}<svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#down"/></svg></summary>
            <label id="link-list-hint" for="link-list-text"></label>
            <textarea id="link-list-text" rows="3" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="none"
                      placeholder="{{t('links.paste')}}"></textarea>
        </details>
        <div class="link-list-profile">
            <label for="link-list-format">{{t('links.format')}}</label>
            <select id="link-list-format"></select>
            <select id="link-list-language" aria-label="{{t('composer.subtitle_language')}}" hidden></select>
        </div>
        <p id="link-list-options" hidden></p>
        <p id="link-list-note" role="status" hidden></p>
        <ol id="link-list-items"></ol>
    </div>
    <div class="link-list-footer">
        <p id="link-list-summary" role="status"></p>
        <button id="link-list-submit" type="button" disabled>{{t('composer.submit')}}</button>
    </div>
</dialog>
