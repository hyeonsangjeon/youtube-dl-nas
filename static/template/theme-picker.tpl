<label class="theme-picker" hidden>
    <span class="sr-only">{{t('theme.label')}}</span>
    <svg class="harbor-icon" aria-hidden="true" viewBox="0 0 24 24">
        <g class="theme-sun">
            <circle cx="12" cy="12" r="4.5"/>
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>
        </g>
        <g class="theme-moon">
            <path d="M20.9 14.7A9.3 9.3 0 0 1 9.3 3.1a9.3 9.3 0 1 0 11.6 11.6Z"/>
            <path d="M17 2v7m-3.5-3.5h7" stroke-width="1.7"/>
        </g>
    </svg>
    <select id="theme-selector" autocomplete="off">
        <option value="system">{{t('theme.system')}}</option>
        <option value="light">{{t('theme.light')}}</option>
        <option value="dark">{{t('theme.dark')}}</option>
    </select>
</label>
