<!DOCTYPE html>
% page = get('page', 'downloads')
% collection_id = get('collection_id', '')
<html lang="{{locale}}">

<head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">

    <meta name="description" content="{{t('dashboard.meta_description')}}">
    <meta name="theme-color" content="#fcfaf7">
    <script src="/youtube-dl/static/logical_js/theme.js?v={{app_version}}"></script>
    <meta name="author" content="">
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="icon" type="image/png" sizes="32x32" href="/youtube-dl/static/pwa/favicon-32.png?v={{app_version}}">
    <link rel="apple-touch-icon" sizes="180x180" href="/youtube-dl/static/pwa/apple-touch-icon.png?v={{app_version}}">
    <title>{{(t('workspace.collections') + ' - ') if page == 'collections' else (t('workspace.ai_connect') + ' - ') if page == 'ai-connect' else ''}}youtube-dl NAS</title>

    <link href="/youtube-dl/static/css/bootstrap.min.css" rel="stylesheet">
    <link href="/youtube-dl/static/css/style.css?v={{app_version}}-delivery" rel="stylesheet">
    <link href="/youtube-dl/static/css/workspace.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/harbor-base.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/banner-photo.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/harbor.css?v={{app_version}}" rel="stylesheet">
    % if page == 'downloads':
    <link href="/youtube-dl/static/css/phone-share.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/delivery.css?v={{app_version}}-transfer" rel="stylesheet">
    <link href="/youtube-dl/static/css/link-list.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/filename-pattern.css?v={{app_version}}" rel="stylesheet">
    % end
    <link href="/youtube-dl/static/css/theme.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/mobile.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/media-preview.css?v={{app_version}}" rel="stylesheet">
    <link href="/youtube-dl/static/css/trusted-devices.css?v={{app_version}}" rel="stylesheet">
</head>

<body class="dashboard-page" data-page="{{page}}" data-collection-id="{{collection_id}}"
      data-preview-scope="{{get('preview_scope', '')}}">
<a class="skip-navigation" href="#main-content">{{t('workspace.skip_navigation')}}</a>

<div class="site-wrapper">
    <div class="site-wrapper-inner">
        <div class="cover-container">

            <header class="app-header">
                <div class="app-identity">
                    <img src="/youtube-dl/static/pwa/icon-192.png?v={{app_version}}" width="44" height="44" alt="Popo">
                    <div>
                        <h1 class="app-title">youtube-dl NAS</h1>
                        <p class="sr-only">{{t('dashboard.subtitle')}}</p>
                    </div>
                </div>
                <nav class="workspace-nav" aria-label="{{t('workspace.navigation')}}">
                    <a href="/youtube-dl"{{!' aria-current="page"' if page == 'downloads' else ''}}>
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#download"/></svg>
                        {{t('workspace.downloads')}}
                    </a>
                    <a href="/youtube-dl/collections"{{!' aria-current="page"' if page == 'collections' else ''}}>
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#folder"/></svg>
                        {{t('workspace.collections')}}
                    </a>
                    <a href="/youtube-dl/ai-connect"{{!' aria-current="page"' if page == 'ai-connect' else ''}}>
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#spark"/></svg>
                        {{t('workspace.ai_connect')}}
                    </a>
                </nav>
                <div class="app-meta">
                    <span id="connection-status" class="connection-chip status-pending">{{t('dashboard.connecting')}}</span>
                    <form class="locale-form locale-form-dashboard" action="/locale" method="POST">
                        <input type="hidden" name="next" value="{{locale_next}}">
                        <label for="locale-selector" class="sr-only">{{t('common.language')}}</label>
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#globe"/></svg>
                        <select id="locale-selector" name="locale" aria-label="{{t('common.language')}}" onchange="this.form.submit()">
                        % for locale_code, locale_name in locale_options:
                            <option value="{{locale_code}}"{{!' selected' if locale_code == locale else ''}}>{{locale_name}}</option>
                        % end
                        </select>
                    </form>
                    <button type="button" id="devices-open" aria-haspopup="dialog" aria-controls="devices-dialog"
                            title="{{t('devices.title')}}" aria-label="{{t('devices.open')}}">
                        <svg class="harbor-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M11 16H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1M9 16v4m-3 0h5"/>
                            <rect x="14" y="9" width="8" height="12" rx="1.5"/>
                            <path d="M17.6 18.1h.8"/>
                        </svg>
                        <span>
                            <span class="user-chip">{{userNm}}</span>
                            {{t('devices.open')}}
                        </span>
                    </button>
                    % include('static/template/theme-picker.tpl')
                    <form class="logout-form" method="POST" action="/logout">
                        <button type="submit" class="logout-btn" title="{{t('dashboard.logout')}}" aria-label="{{t('dashboard.logout')}}">
                            <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#logout"/></svg>
                            <span class="sr-only">{{t('dashboard.logout')}}</span>
                        </button>
                    </form>
                </div>
            </header>

            % if page == 'downloads':
            <div class="dashboard-layout">
                <main id="main-content" class="dashboard-main" tabindex="-1">
                    <section class="panel download-composer" aria-labelledby="new-download-heading">
                        <form id="form1" class="download-form">
                            <div class="harbor-banner">
                                <div class="harbor-scene" aria-hidden="true"></div>
                                <div class="composer-heading">
                                    <h2 id="new-download-heading">{{t('composer.heading')}}<svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#spark"/></svg></h2>
                                    <div class="mode-tabs" role="group" aria-label="{{t('composer.mode_label')}}">
                                        <button type="button" class="mode-tab active" data-download-mode="video" aria-pressed="true"><svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#video"/></svg>{{t('composer.video')}}</button>
                                        <button type="button" class="mode-tab" data-download-mode="audio" aria-pressed="false"><svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#audio"/></svg>{{t('composer.audio')}}</button>
                                        <button type="button" class="mode-tab" data-download-mode="subtitle" aria-pressed="false"><svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#subtitle"/></svg>{{t('composer.subtitle')}}</button>
                                    </div>
                                </div>
                                <div class="composer-grid">
                                    <div class="form-field url-field">
                                        <label for="url" class="sr-only">{{t('composer.url')}}</label>
                                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#link"/></svg>
                                        <input name="url" id="url" type="url" class="form-control admin-control" placeholder="{{t('composer.url')}}" required inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false">
                                        <button type="button" id="open-link-list" aria-controls="link-list" aria-haspopup="dialog"
                                                aria-label="{{t('links.heading')}}" title="{{t('links.heading')}}" hidden>
                                            <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#layers"/></svg>
                                            <span>{{t('links.open')}}</span>
                                        </button>
                                    </div>
                                    <label class="form-field quality-field">
                                        <span class="sr-only">{{t('composer.quality')}}</span>
                                        <select title="{{t('composer.resolution_title')}}" id="selResolution" class="form-control admin-control">
                                            <optgroup label="{{t('composer.video')}}">
                                                <option value="best">{{t('composer.best')}}</option>
                                                <option value="compatible-mp4" title="{{t('composer.compatible_mp4')}}">{{t('composer.compatible_mp4_short')}}</option>
                                                <option>2160p</option>
                                                <option>1440p</option>
                                                <option>1080p</option>
                                                <option>720p</option>
                                                <option>480p</option>
                                                <option>360p</option>
                                                <option>240p</option>
                                                <option>144p</option>
                                            </optgroup>
                                            <optgroup label="{{t('composer.audio')}}">
                                                <option value="audio-m4a">M4A</option>
                                                <option value="audio-mp3">MP3</option>
                                                <option value="audio-opus">Opus</option>
                                            </optgroup>
                                            <optgroup label="{{t('composer.subtitle')}}">
                                                <option value="srt">SRT</option>
                                                <option value="vtt">VTT</option>
                                            </optgroup>
                                        </select>
                                    </label>
                                    <label class="form-field subtitle-field" id="subtitleLanguageContainer" hidden>
                                        <span class="sr-only">{{t('composer.subtitle_language')}}</span>
                                        <select title="{{t('composer.subtitle_language_title')}}" id="selSubtitleLanguage" class="form-control admin-control">
                                        <option value="en">English</option>
                                        <option value="ko">Korean</option>
                                        <option value="ja">Japanese</option>
                                        <option value="zh-Hans">Chinese (Simplified)</option>
                                        <option value="es">Spanish</option>
                                        <option value="fr">French</option>
                                        <option value="de">German</option>
                                        <option value="it">Italian</option>
                                        <option value="pt">Portuguese</option>
                                        <option value="ru">Russian</option>
                                        <option value="zh-Hant">Chinese (Traditional)</option>
                                        <option value="ar">Arabic</option>
                                        <option value="hi">Hindi</option>
                                        <option value="th">Thai</option>
                                        <option value="vi">Vietnamese</option>
                                        <option value="ab">Abkhazian</option>
                                        <option value="aa">Afar</option>
                                        <option value="af">Afrikaans</option>
                                        <option value="ak">Akan</option>
                                        <option value="sq">Albanian</option>
                                        <option value="am">Amharic</option>
                                        <option value="hy">Armenian</option>
                                        <option value="as">Assamese</option>
                                        <option value="ay">Aymara</option>
                                        <option value="az">Azerbaijani</option>
                                        <option value="bn">Bangla</option>
                                        <option value="ba">Bashkir</option>
                                        <option value="eu">Basque</option>
                                        <option value="be">Belarusian</option>
                                        <option value="bho">Bhojpuri</option>
                                        <option value="bs">Bosnian</option>
                                        <option value="br">Breton</option>
                                        <option value="bg">Bulgarian</option>
                                        <option value="my">Burmese</option>
                                        <option value="ca">Catalan</option>
                                        <option value="ceb">Cebuano</option>
                                        <option value="co">Corsican</option>
                                        <option value="hr">Croatian</option>
                                        <option value="cs">Czech</option>
                                        <option value="da">Danish</option>
                                        <option value="dv">Divehi</option>
                                        <option value="nl">Dutch</option>
                                        <option value="dz">Dzongkha</option>
                                        <option value="en-orig">English (Original)</option>
                                        <option value="eo">Esperanto</option>
                                        <option value="et">Estonian</option>
                                        <option value="ee">Ewe</option>
                                        <option value="fo">Faroese</option>
                                        <option value="fj">Fijian</option>
                                        <option value="fil">Filipino</option>
                                        <option value="fi">Finnish</option>
                                        <option value="gaa">Ga</option>
                                        <option value="gl">Galician</option>
                                        <option value="lg">Ganda</option>
                                        <option value="ka">Georgian</option>
                                        <option value="el">Greek</option>
                                        <option value="gn">Guarani</option>
                                        <option value="gu">Gujarati</option>
                                        <option value="ht">Haitian Creole</option>
                                        <option value="ha">Hausa</option>
                                        <option value="haw">Hawaiian</option>
                                        <option value="iw">Hebrew</option>
                                        <option value="hmn">Hmong</option>
                                        <option value="hu">Hungarian</option>
                                        <option value="is">Icelandic</option>
                                        <option value="ig">Igbo</option>
                                        <option value="id">Indonesian</option>
                                        <option value="iu">Inuktitut</option>
                                        <option value="ga">Irish</option>
                                        <option value="jv">Javanese</option>
                                        <option value="kl">Kalaallisut</option>
                                        <option value="kn">Kannada</option>
                                        <option value="kk">Kazakh</option>
                                        <option value="kha">Khasi</option>
                                        <option value="km">Khmer</option>
                                        <option value="rw">Kinyarwanda</option>
                                        <option value="kri">Krio</option>
                                        <option value="ku">Kurdish</option>
                                        <option value="ky">Kyrgyz</option>
                                        <option value="lo">Lao</option>
                                        <option value="la">Latin</option>
                                        <option value="lv">Latvian</option>
                                        <option value="ln">Lingala</option>
                                        <option value="lt">Lithuanian</option>
                                        <option value="lua">Luba-Lulua</option>
                                        <option value="luo">Luo</option>
                                        <option value="lb">Luxembourgish</option>
                                        <option value="mk">Macedonian</option>
                                        <option value="mg">Malagasy</option>
                                        <option value="ms">Malay</option>
                                        <option value="ml">Malayalam</option>
                                        <option value="mt">Maltese</option>
                                        <option value="gv">Manx</option>
                                        <option value="mi">Māori</option>
                                        <option value="mr">Marathi</option>
                                        <option value="mn">Mongolian</option>
                                        <option value="mfe">Morisyen</option>
                                        <option value="ne">Nepali</option>
                                        <option value="new">Newari</option>
                                        <option value="nso">Northern Sotho</option>
                                        <option value="no">Norwegian</option>
                                        <option value="ny">Nyanja</option>
                                        <option value="oc">Occitan</option>
                                        <option value="or">Odia</option>
                                        <option value="om">Oromo</option>
                                        <option value="os">Ossetic</option>
                                        <option value="pam">Pampanga</option>
                                        <option value="ps">Pashto</option>
                                        <option value="fa">Persian</option>
                                        <option value="pl">Polish</option>
                                        <option value="pt-PT">Portuguese (Portugal)</option>
                                        <option value="pa">Punjabi</option>
                                        <option value="qu">Quechua</option>
                                        <option value="ro">Romanian</option>
                                        <option value="rn">Rundi</option>
                                        <option value="sm">Samoan</option>
                                        <option value="sg">Sango</option>
                                        <option value="sa">Sanskrit</option>
                                        <option value="gd">Scottish Gaelic</option>
                                        <option value="sr">Serbian</option>
                                        <option value="crs">Seselwa Creole French</option>
                                        <option value="sn">Shona</option>
                                        <option value="sd">Sindhi</option>
                                        <option value="si">Sinhala</option>
                                        <option value="sk">Slovak</option>
                                        <option value="sl">Slovenian</option>
                                        <option value="so">Somali</option>
                                        <option value="st">Southern Sotho</option>
                                        <option value="su">Sundanese</option>
                                        <option value="sw">Swahili</option>
                                        <option value="ss">Swati</option>
                                        <option value="sv">Swedish</option>
                                        <option value="tg">Tajik</option>
                                        <option value="ta">Tamil</option>
                                        <option value="tt">Tatar</option>
                                        <option value="te">Telugu</option>
                                        <option value="bo">Tibetan</option>
                                        <option value="ti">Tigrinya</option>
                                        <option value="to">Tongan</option>
                                        <option value="ts">Tsonga</option>
                                        <option value="tn">Tswana</option>
                                        <option value="tum">Tumbuka</option>
                                        <option value="tr">Turkish</option>
                                        <option value="tk">Turkmen</option>
                                        <option value="uk">Ukrainian</option>
                                        <option value="ur">Urdu</option>
                                        <option value="ug">Uyghur</option>
                                        <option value="uz">Uzbek</option>
                                        <option value="ve">Venda</option>
                                        <option value="war">Waray</option>
                                        <option value="cy">Welsh</option>
                                        <option value="fy">Western Frisian</option>
                                        <option value="wo">Wolof</option>
                                        <option value="xh">Xhosa</option>
                                        <option value="yi">Yiddish</option>
                                        <option value="yo">Yoruba</option>
                                        <option value="zu">Zulu</option>
                                        </select>
                                    </label>
                                    <button id="send" type="submit" class="btn btn-primary submit-btn">
                                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#plus"/></svg>
                                        {{t('composer.submit')}}
                                    </button>
                                </div>
                                % include('static/template/banner-photo.tpl')
                            </div>
                            <details id="download-options" class="composer-options">
                                <summary>
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#options"/></svg>
                                    {{t('composer.options')}}<svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#down"/></svg>
                                    <span id="playlist-guard-badge" class="options-alert" hidden>{{t('composer.playlist_detected')}}</span>
                                </summary>
                                <div class="composer-options-grid">
                                    % include('static/template/filename-pattern.tpl')
                                    <label id="playlist-scope-field" class="form-field" hidden>
                                        <span>{{t('composer.playlist_scope')}}</span>
                                        <select id="playlist-mode" class="form-control admin-control">
                                            <option value="">{{t('composer.playlist_choose')}}</option>
                                            <option value="single">{{t('composer.playlist_single')}}</option>
                                            <option value="first10">{{t('composer.playlist_first10')}}</option>
                                            <option value="all">{{t('composer.playlist_all')}}</option>
                                        </select>
                                        <small id="playlist-scope-hint">{{t('composer.playlist_hint')}}</small>
                                    </label>
                                    <label class="option-toggle">
                                        <input id="write-thumbnail" type="checkbox">
                                        <span>
                                            <strong>{{t('composer.thumbnail_sidecar')}}</strong>
                                            <small>{{t('composer.thumbnail_sidecar_hint')}}</small>
                                        </span>
                                    </label>
                                    <label class="form-field">
                                        <span>{{t('composer.mobile_share_default')}}</span>
                                        <select id="share-default-profile" class="form-control admin-control">
                                            <option value="best">{{t('composer.share_best')}}</option>
                                            <option value="compatible-mp4">{{t('composer.compatible_mp4_short')}}</option>
                                            <option value="1080p">1080p</option>
                                            <option value="720p">720p</option>
                                            <option value="audio-mp3">MP3</option>
                                            <option value="audio-m4a">M4A</option>
                                            <option value="audio-opus">Opus</option>
                                            <option value="ask">{{t('composer.share_ask')}}</option>
                                        </select>
                                        <small>{{t('composer.mobile_share_hint')}}</small>
                                    </label>
                                    <div class="form-field bookmarklet-field">
                                        <span>{{t('composer.bookmarklet_heading')}}</span>
                                        <a id="bookmarklet-link" class="btn btn-default bookmarklet-link" href="#" draggable="true">
                                            <span class="glyphicon glyphicon-bookmark" aria-hidden="true"></span>
                                            <span>{{t('composer.bookmarklet_link')}}</span>
                                        </a>
                                        <small>{{t('composer.bookmarklet_hint')}}</small>
                                    </div>
                                    % include('static/template/phone-share.tpl')
                                    <div id="cookies-management" class="cookies-management" data-state="loading">
                                        <div class="cookies-management-copy">
                                            <strong>{{t('composer.cookies_heading')}}</strong>
                                            <span id="cookies-status" class="cookies-status" role="status" aria-live="polite">{{t('composer.cookies_loading')}}</span>
                                            <small>{{t('composer.cookies_sensitive_hint')}}</small>
                                            <small id="cookies-mounted-hint" hidden>{{t('composer.cookies_mounted_hint')}}</small>
                                        </div>
                                        <div class="cookies-management-actions">
                                            <label id="cookies-upload-label" class="btn btn-default cookies-upload-button" for="cookies-file">
                                                <span class="glyphicon glyphicon-upload" aria-hidden="true"></span>
                                                <span id="cookies-upload-text">{{t('composer.cookies_upload')}}</span>
                                            </label>
                                            <input id="cookies-file" class="cookies-file-input" type="file" name="cookies_file" accept=".txt,text/plain">
                                            <button id="cookies-delete" type="button" class="btn btn-default" hidden>
                                                <span class="glyphicon glyphicon-trash" aria-hidden="true"></span>
                                                {{t('composer.cookies_remove')}}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </details>
                        </form>
                        % include('static/template/link-list.tpl')
                    </section>

                    % include('static/template/delivery-colors.tpl')
                    <section class="panel activity-panel is-idle">
                        <div class="panel-heading-row">
                            <div class="activity-heading">
                                <h2><svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#pulse"/></svg>{{t('activity.heading')}}</h2>
                                <button id="delivery-motion" type="button" hidden
                                        title="{{t('activity.pause_motion')}}" aria-label="{{t('activity.pause_motion')}}">
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                                        <path d="M3 2h3v12H3zm7 0h3v12h-3z"/>
                                        <path d="M4 2l10 6-10 6z"/>
                                    </svg>
                                    {{t('activity.motion')}}
                                </button>
                                <p id="activity-summary">{{t('activity.no_active')}}</p>
                            </div>
                            <span id="queue-count" class="metric-pill">{{t('activity.queue_count', count=0)}}</span>
                            <button type="button" class="activity-metrics" id="storage-toggle" aria-expanded="false" aria-controls="storage-details">
                                <span class="sr-only">{{t('storage.heading')}}</span>
                                <svg class="storage-ring" viewBox="0 0 30 30" aria-hidden="true">
                                    <circle cx="15" cy="15" r="13" />
                                    <circle cx="15" cy="15" r="13" pathLength="100" transform="rotate(-90 15 15)" id="storage-arc" stroke-dasharray="0 100" />
                                    <use href="/youtube-dl/static/images/icons.svg#drive" x="7" y="7" width="16" height="16" />
                                </svg>
                                <span id="storage-status" class="metric-pill storage-pill" hidden></span>
                                <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#down"/></svg>
                            </button>
                        </div>
                        <div id="storage-details" hidden>
                            <div class="storage-caption">
                                <strong>{{t('storage.heading')}}</strong>
                                <span id="storage-usage"></span>
                            </div>
                            <div class="storage-track" aria-hidden="true"><span></span></div>
                            <p id="storage-hint"></p>
                        </div>
                        <div class="activity-content">
                            <div class="activity-thumbnail">
                                <img id="activity-thumbnail-image" src="" alt="" style="display: none;">
                                <span id="activity-thumbnail-placeholder" class="media-tile" aria-hidden="true"></span>
                            </div>
                            <div class="activity-main">
                                <div class="activity-title-row">
                                    <strong id="activity-title">{{t('activity.idle')}}</strong>
                                    <div class="activity-title-actions">
                                        <span id="activity-status" class="status-tag status-pending" role="status">{{t('activity.idle')}}</span>
                                        <button id="cancel-active" type="button" class="activity-stop" hidden
                                                title="{{t('activity.cancel_title')}}" aria-label="{{t('activity.cancel_title')}}">
                                            <span class="glyphicon glyphicon-stop" aria-hidden="true"></span>
                                        </button>
                                    </div>
                                </div>
                                <p id="activity-channel">{{t('activity.waiting_next')}}</p>
                                <div id="activity-transfer" class="activity-transfer" hidden>
                                    <span id="progress-text" hidden></span>
                                    <span id="activity-bytes" hidden></span>
                                    <span id="activity-speed" hidden></span>
                                    <span id="activity-eta" hidden></span>
                                </div>
                            </div>
                            <div id="progress-container" class="progress-shell" hidden>
                                <div class="delivery-route" aria-hidden="true">
                                    <div class="delivery-position">
                                        % include('static/template/delivery-panda.tpl')
                                    </div>
                                </div>
                                <div class="progress">
                                    <div id="progress-bar" class="progress-bar" role="progressbar" aria-labelledby="activity-title"
                                         aria-describedby="activity-summary activity-status activity-transfer"
                                         aria-valuemin="0" aria-valuemax="100"></div>
                                </div>
                            </div>
                        </div>
                        <div class="queue-section">
                            <div class="queue-section-heading">
                                <strong>{{t('activity.up_next')}}</strong>
                                <span id="queue-summary">{{t('activity.queue_empty')}}</span>
                            </div>
                            <div id="preflight-receipt" class="preflight-receipt" hidden></div>
                            <div id="queue-items" class="queue-items">
                                <div class="queue-empty">{{t('activity.queue_hint')}}</div>
                            </div>
                        </div>
                    </section>

                    <div id="messages" class="message-stack"></div>
                    <div id="queue" class="sr-only"></div>

                    <section class="panel download-history">
                        <div class="history-header">
                            <div>
                                <h2 class="history-title"><span class="media-tile" aria-hidden="true"></span>{{t('history.heading')}}</h2>
                                <p id="history-result-count" class="history-subtitle" role="status">{{t('history.download_count', count=0)}}</p>
                            </div>
                            <div class="history-actions">
                                <button id="history-insights-toggle" type="button" class="history-insights-toggle"
                                        title="{{t('history.insights_open_title')}}" aria-label="{{t('history.insights_open_title')}}" aria-expanded="false">
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#chart"/></svg>
                                </button>
                                <div class="history-view-switch" role="group" aria-label="{{t('history.view_label')}}">
                                    <button id="history-view-list" type="button" class="history-view-btn is-active" data-history-view="list" title="{{t('history.list_title')}}" aria-pressed="true">
                                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#list"/></svg>
                                        <span class="sr-only">{{t('history.list')}}</span>
                                    </button>
                                    <button id="history-view-grid" type="button" class="history-view-btn" data-history-view="grid" title="{{t('history.grid_title')}}" aria-pressed="false">
                                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#grid"/></svg>
                                        <span class="sr-only">{{t('history.grid')}}</span>
                                    </button>
                                </div>
                                <button id="refresh-history" class="btn btn-default btn-sm history-tool" title="{{t('history.refresh')}}" aria-label="{{t('history.refresh')}}">
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#refresh"/></svg> <span class="tool-label">{{t('history.refresh')}}</span>
                                </button>
                            </div>
                        </div>
                        <div class="history-controls">
                            <div class="history-search-group">
                                <label class="sr-only" for="history-search-scope">{{t('search.scope')}}</label>
                                <select id="history-search-scope" aria-label="{{t('search.scope')}}">
                                    <option value="files">{{t('search.files')}}</option>
                                    <option value="subtitles">{{t('search.subtitles')}}</option>
                                </select>
                                <input id="history-search" class="form-control input-sm history-search" type="search" autocomplete="off" enterkeyhint="search" aria-label="{{t('history.search_placeholder')}}" placeholder="{{t('history.search_placeholder')}}">
                                <button id="history-search-button" class="btn btn-default btn-sm history-search-button" type="button" title="{{t('history.search')}}" aria-label="{{t('history.search')}}">
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#search"/></svg>
                                </button>
                            </div>
                            <button id="history-filters-toggle" type="button" class="btn btn-default history-filters-toggle" aria-expanded="false" aria-controls="history-filter-panel">
                                <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#options"/></svg>
                                {{t('history.filters')}} <span id="history-filter-count"></span>
                            </button>
                            <div id="history-filter-panel" class="history-filter-panel">
                            <select id="history-sort" class="form-control input-sm history-select" title="{{t('history.sort_title')}}">
                                <option value="date-desc">{{t('history.sort_newest')}}</option>
                                <option value="date-asc">{{t('history.sort_oldest')}}</option>
                                <option value="title-asc">{{t('history.sort_title_asc')}}</option>
                                <option value="title-desc">{{t('history.sort_title_desc')}}</option>
                                <option value="channel-asc">{{t('history.sort_channel_asc')}}</option>
                                <option value="channel-desc">{{t('history.sort_channel_desc')}}</option>
                                <option value="quality-asc">{{t('history.sort_quality_asc')}}</option>
                                <option value="quality-desc">{{t('history.sort_quality_desc')}}</option>
                                <option value="status-asc">{{t('history.sort_status_asc')}}</option>
                                <option value="status-desc">{{t('history.sort_status_desc')}}</option>
                            </select>
                            <select id="history-status-filter" class="form-control input-sm history-select" title="{{t('history.filter_status_title')}}">
                                <option value="all">{{t('history.all_statuses')}}</option>
                                <option value="completed">{{t('history.completed')}}</option>
                                <option value="file_only">{{t('history.mounted_files')}}</option>
                                <option value="failed">{{t('history.failed')}}</option>
                                <option value="error">{{t('history.error')}}</option>
                                <option value="unknown">{{t('history.unknown')}}</option>
                            </select>
                            <div class="history-type-switch" role="group" aria-label="{{t('history.filter_type_label')}}">
                                <button type="button" class="history-type-option is-active" data-history-type="all"><svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#layers"/></svg>{{t('history.all')}}</button>
                                <button type="button" class="history-type-option" data-history-type="video">
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#video"/></svg><span>{{t('history.video')}}</span>
                                </button>
                                <button type="button" class="history-type-option" data-history-type="audio">
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#audio"/></svg><span>{{t('history.audio')}}</span>
                                </button>
                                <button type="button" class="history-type-option" data-history-type="subtitle">
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#subtitle"/></svg><span>{{t('history.subtitles')}}</span>
                                </button>
                                <button type="button" class="history-type-option" data-history-type="file">
                                    <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#file"/></svg><span>{{t('history.files')}}</span>
                                </button>
                            </div>
                            <button id="reset-history-filters" class="btn btn-default btn-sm"><svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#refresh"/></svg>{{t('history.reset')}}</button>
                            </div>
                        </div>
                        <section id="subtitle-search-results" aria-label="{{t('search.subtitles')}}" hidden></section>
                        <div class="table-responsive">
                            <div class="table-container">
                                <table class="table table-modern">
                                    <thead>
                                        <tr>
                                            <th class="col-title">{{t('history.video_title')}}</th>
                                            <th class="col-downloaded">{{t('history.downloaded')}}</th>
                                            <th class="col-resolution">{{t('history.type_quality')}}</th>
                                            <th class="col-status">{{t('history.status')}}</th>
                                            <th class="col-size">{{t('history.size')}}</th>
                                            <th class="col-actions">{{t('history.actions')}}</th>
                                        </tr>
                                    </thead>
                                    <tbody id="completeInfo">
                                        <!-- Download history items will be dynamically added here -->
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <div id="history-grid" class="history-grid"></div>
                        <div id="history-card-list" class="history-card-list"></div>
                        <div id="history-pager" class="history-pager"></div>
                        <button id="clear-history" type="button" class="btn btn-default btn-sm history-clear">
                            <span class="glyphicon glyphicon-list-alt" aria-hidden="true"></span> {{t('history.clear_rows')}}
                        </button>
                    </section>
                </main>

                <div id="history-detail-backdrop" class="detail-backdrop" aria-hidden="true" hidden></div>
                <aside id="history-detail-drawer" class="detail-drawer detail-is-overview" aria-live="polite"
                       aria-label="{{t('history.insights_title')}}">
                    <div class="detail-empty">
                        <svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#chart"/></svg>
                        <h2>{{t('history.insights_title')}}</h2>
                        <p>{{t('history.insights_scope')}}</p>
                    </div>
                </aside>
            </div>
            % elif page == 'collections':
                % include('static/template/collections.tpl')
            % elif page == 'ai-connect':
                % include('static/template/ai-connect.tpl')
            % end

            <div class="mastfoot">
                <div class="inner">
                  <p class="lead">                    
                    <a href="https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md">{{t('footer.supported_sites')}}</a>.<br>
                  </p>
                    <p>
                        {{t('footer.credit')}}
                    </p>
                    <p>{{t('common.latest_version', version=app_version)}}</p>
                    <a href="https://www.youtube.com/watch?v=s9mO5q6GiAc">{{t('footer.watch_demo')}}</a>
                </div>
            </div>

        </div>
    </div>
</div>

% include('static/template/trusted-devices.tpl')
<script src="/youtube-dl/static/js/jquery-3.7.1.min.js"></script>
<script src="/youtube-dl/static/js/bootstrap-3.4.1.min.js"></script>
<script>
    window.YDLNAS_LOCALE = {{!locale_json}};
    window.YDLNAS_I18N = {{!translations_json}};
    window.YDLNAS_SHARED_URL = {{!shared_url_json}};
</script>
<script src="/youtube-dl/static/logical_js/device-keys.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/device-name.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/trusted-devices.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/banner-photo.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/media-ui.js?v={{app_version}}-transfer"></script>
% if page == 'downloads':
<script src="/youtube-dl/static/logical_js/download-profile.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/filename-pattern.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/link-list.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/phone-share.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/bookmarklet.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/history-insights.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/library-search.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/logic.js?v={{app_version}}-transfer"></script>
% else:
<script src="/youtube-dl/static/logical_js/mcp-clients.js?v={{app_version}}"></script>
<script src="/youtube-dl/static/logical_js/workspace.js?v={{app_version}}"></script>
% end
<script>
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function() {
            navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function(error) {
                console.warn('PWA service worker registration failed:', error);
            });
        });
    }
</script>
</body>

</html>
