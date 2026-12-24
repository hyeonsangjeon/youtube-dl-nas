/**
 * @fileOverview Client-side logic for a YouTube download web application.
 * This file manages the WebSocket connection and reconnection logic, state restoration and saving via localStorage,
 * dynamic UI updates for download history, progress display, and user notifications.
 *
 * @global {boolean} thdYn - Flag indicating if the history has been restored or a download has been completed.
 * @global {WebSocket|null} wsEventBus - WebSocket connection instance used for communication.
 * @global {string|null} sessionId - Session identifier, if applicable.
 * @global {number} reconnectAttempts - Number of current WebSocket reconnection attempts.
 * @global {number} maxReconnectAttempts - Maximum allowed WebSocket reconnection attempts.
 * @global {number} reconnectDelay - Delay duration (in milliseconds) between reconnection attempts.
 *
 * @function connectWebSocket
 * @description Initializes the WebSocket connection to the server. Reuses an existing open connection if available,
 *              otherwise creates a new connection. On connection, requests download history and resets reconnection parameters.
 *
 * @function attemptReconnect
 * @description Attempts to reconnect to the WebSocket server using an exponential backoff strategy, stopping after a maximum number of attempts.
 *
 * @function saveLocalState
 * @description Saves the current download history and the timestamp of the last update into localStorage.
 *
 * @function restoreLocalState
 * @description Restores the download history from localStorage if the saved state is less than 24 hours old and updates the UI.
 *
 * @function getDownloadHistory
 * @description Extracts download history entries from the DOM and returns them as an array of history objects.
 *
 * @function restoreDownloadHistory
 * @description Populates the UI download history table with previously saved history items. Generates a unique UUID if one is not provided.
 *
 * @function generateUuid
 * @description Generates a unique identifier (UUID) using a pseudo-random number algorithm.
 * @returns {string} A generated UUID string.
 *
 * @function addHistoryItem
 * @description Creates a UUID and calls addHistoryItemWithUuid to insert a new history item into the UI.
 *
 * @function addHistoryItemWithUuid
 * @description Adds a new download history item to the UI with proper escaping and download URL generation.
 * @param {string} resolution - The resolution tag used for the download.
 * @param {string} channel - The name of the YouTube channel.
 * @param {string} title - The title of the video.
 * @param {string} uuid - Unique identifier for the history item.
 * @param {string} [filepath] - Optional file path of the downloaded file.
 * @param {string} [filename] - Optional name of the downloaded file.
 *
 * @function addMessage
 * @description Displays a notification message on the UI with an appropriate alert style. Supports auto-hiding after a timeout.
 * @param {string} message - The message content to be displayed.
 * @param {string} [type='info'] - The type of alert (e.g., 'info', 'warning', 'success', 'error').
 * @param {boolean} [autoHide=true] - Flag to determine if the message should disappear automatically.
 * @returns {string} The unique identifier for the created message element.
 *
 * @function clearMessages
 * @description Removes all
 *
 * @function messagesTxt
 * @description Processes incoming messages, determines the message type, and updates the UI accordingly.
 *              It handles various types such as history restoration, download progress, and UI updates for the title,
 *              channel, and thumbnail.
 * @param {string} msg - The raw message string received via the WebSocket.
 *
 * @function getResolutionClass
 * @description Determines a CSS class for the resolution tag based on the provided resolution string.
 * @param {string} resolution - The resolution string (e.g., '1080p', '720p', 'audio').
 * @returns {string} A CSS class name corresponding to the resolution.
 *
 * @function showConfirmModal
 * @description Renders a modal dialog to confirm critical actions like deletion or clearing of history.
 * @param {string} title - The title of the confirm modal.
 * @param {string} message - The message body for the confirm modal.
 * @param {Function} onConfirm - Callback function to execute if the user confirms the action.
 *
 * @function clearAllHistory
 * @description Sends an AJAX request to clear all download history from the server and updates the UI accordingly.
 *
 * @function deleteHistoryItem
 * @description Sends an AJAX request to delete a specific download history item using its UUID and refreshes the UI afterward.
 * @param {string} uuid - The unique identifier for the history item to be deleted.
 *
 * @event DOMContentLoaded
 * @description The initialization function that is executed once the document is ready. It sets up event handlers,
 *              restores local state, initializes the WebSocket connection, and binds click events for sending download
 *              requests, refreshing history, and deleting history items.
 */

var thdYn = false;
var wsEventBus = null;
var sessionId = null;
var reconnectAttempts = 0;
var maxReconnectAttempts = 5;
var reconnectDelay = 1000; // 1second

function translate(key, values) {
    const catalog = window.YDLNAS_I18N || {};
    let text = catalog[key] || key;
    Object.keys(values || {}).forEach(function(name) {
        text = text.split('{' + name + '}').join(String(values[name]));
    });
    return text;
}

function appLocale() {
    return window.YDLNAS_LOCALE || 'en';
}

function localizeSubtitleLanguageOptions() {
    const select = document.getElementById('selSubtitleLanguage');
    if (!select || typeof Intl === 'undefined' || typeof Intl.DisplayNames !== 'function') {
        return;
    }

    let displayNames;
    try {
        displayNames = new Intl.DisplayNames([appLocale()], { type: 'language' });
    } catch (error) {
        return;
    }

    Array.prototype.forEach.call(select.options, function(option) {
        if (option.value === 'en-orig') {
            option.textContent = translate('composer.english_original');
            return;
        }
        try {
            option.textContent = displayNames.of(option.value) || option.textContent;
        } catch (error) {
            // Keep the bundled English label for uncommon extractor language codes.
        }
    });
}
//---------------------------------------------------------------------------------------------------//
$(document).ready(function() {
    if (!$('body').hasClass('dashboard-page')) {
        return;
    }

    localizeSubtitleLanguageOptions();
});
//---------------------------------------------------------------------------------------------------//

$(function () {
    if (!$('body').hasClass('dashboard-page')) {
        return;
    }

    let historyRestoreCount = 0;
    let isHistoryRestoring = false;
    let maxMessages = 5;
    let historyItems = [];
    let historyPrefs = loadHistoryPrefs();
    let selectedHistoryUuid = null;
    let historyOverviewOpen = false;
    let historyDrawerReturnFocus = null;
    let activeDownload = null;
    let activityRevision = 0;
    let statusRequest = 0;
    const countDelivery = window.YDLNAS_MEDIA_UI.deliveryCounter();
    const moveCourier = window.YDLNAS_MEDIA_UI.deliveryWalker(
        document.querySelector('.delivery-position'), document.getElementById('progress-bar')
    );
    let deliveryMessageId;
    let messageSequence = 0;
    let queueCount = 0;
    let queueItems = [];
    let preflightReceipt = null;
    let dismissedPreflightReceiptId = '';
    let preflightCountdownTimer = null;
    let statusPollTimer = null;
    let historyFetchInFlight = false;
    let pendingHistoryRefresh = false;
    let dashboardRefreshTimer = null;
    let hasOpenedWebSocket = false;
    let lastPlaylistKind = 'single';
    const historyPageSize = 20;
    const historyDrawerMedia = 'all';
    let currentHistoryPage = 1;
    const emptyColspan = 6;

    console.log("Document ready - initializing...");

    const pageParams = new URLSearchParams(window.location.search);
    let requestedHistoryUuid = pageParams.get('item') || '';
    const sharedStatus = pageParams.get('shared');
    if (sharedStatus === 'queued') {
        addMessage(translate('message.shared_queued'), 'success');
    } else if (sharedStatus === 'duplicate') {
        addMessage(translate('message.shared_duplicate'), 'warning');
    } else if (sharedStatus === 'review') {
        addMessage(translate('message.shared_review'), 'info');
    } else if (sharedStatus === 'missing') {
        addMessage(translate('message.shared_missing'), 'warning');
    } else if (sharedStatus === 'invalid') {
        addMessage(translate('message.shared_invalid'), 'error');
    } else if (sharedStatus === 'storage') {
        addMessage(translate('server.storage_critical'), 'error');
    }
    if (window.YDLNAS_SHARED_URL) {
        $('#url').val(window.YDLNAS_SHARED_URL);
    }
    if (sharedStatus && window.history.replaceState) {
        pageParams.delete('shared');
        const cleanQuery = pageParams.toString();
        window.history.replaceState({}, document.title, window.location.pathname + (cleanQuery ? '?' + cleanQuery : ''));
    }

    function connectWebSocket() {
        if (wsEventBus && wsEventBus.readyState === WebSocket.OPEN) {
            console.log("WebSocket already connected, skipping...");
            return;
        }

        if (wsEventBus) {
            wsEventBus.close();
            wsEventBus = null;
        }

        try {
            wsEventBus = new WebSocket(window.location.protocol.replace('http','ws')+'//'+window.location.host+'/websocket');
            console.log("WebSocket connecting to: " + window.location.host);

            wsEventBus.onopen = function(evt) {
                console.log("WebSocket opened");
                const isReconnect = hasOpenedWebSocket;
                hasOpenedWebSocket = true;
                reconnectAttempts = 0;
                reconnectDelay = 1000;
                updateConnectionStatus(translate('connection.online'), 'completed');
                messagesTxt("[MSG], WebSocket connection opened.");
                fetchStatus();

                if (isReconnect) {
                    scheduleDashboardRefresh(50);
                }

                setTimeout(() => {
                    if (!isReconnect && wsEventBus && wsEventBus.readyState === WebSocket.OPEN) {
                        console.log("Requesting history...");
                        wsEventBus.send('[REQUEST_HISTORY]');
                    }
                }, 100);
            }

            wsEventBus.onmessage = function(evt) {
                thdYn = true;
                messagesTxt(evt.data);
            }

            wsEventBus.onclose = function(evt) {
                console.log("WebSocket closed, attempting to reconnect...");
                wsEventBus = null;
                updateConnectionStatus(translate('connection.reconnecting'), 'pending');
                messagesTxt("[MSG], Connection lost. Reconnecting...");
                attemptReconnect();
            }

            wsEventBus.onerror = function(evt) {
                console.log("WebSocket error: ", evt);
                updateConnectionStatus(translate('connection.error'), 'failed');
                messagesTxt("[MSG], Connection error occurred.");
            }
        } catch (error) {
            console.error("WebSocket connection failed:", error);
            wsEventBus = null;
            updateConnectionStatus(translate('connection.offline'), 'failed');
            attemptReconnect();
        }
    }

    function attemptReconnect() {
        if (reconnectAttempts >= maxReconnectAttempts) {
            updateConnectionStatus(translate('connection.offline'), 'failed');
            messagesTxt("[MSG], Failed to reconnect. Please refresh the page.");
            return;
        }

        reconnectAttempts++;

        setTimeout(() => {
            console.log(`Reconnection attempt ${reconnectAttempts}/${maxReconnectAttempts}`);
            connectWebSocket();
        }, reconnectDelay);

        reconnectDelay = Math.min(reconnectDelay * 1.5, 10000);
    }

    function classifyPlaylistUrl(value) {
        let parsed;
        try {
            parsed = new URL(String(value || '').trim());
        } catch (error) {
            return 'single';
        }

        const host = parsed.hostname.toLowerCase();
        const path = parsed.pathname.toLowerCase().replace(/\/$/, '');
        if (host.indexOf('youtube.com') >= 0 || host === 'youtu.be') {
            const hasVideo = Boolean(parsed.searchParams.get('v')) || host === 'youtu.be' || path.indexOf('/shorts/') === 0;
            if (parsed.searchParams.get('list')) {
                return hasVideo ? 'video_playlist' : 'playlist';
            }
            if (path === '/playlist') {
                return 'playlist';
            }
            if (/^\/(channel|c|user)\//.test(path) || path.indexOf('/@') === 0) {
                return 'channel';
            }
        }
        if (['playlist', 'album', 'set'].some((key) => parsed.searchParams.get(key))) {
            return 'playlist';
        }
        if (/(^|\/)(playlist|playlists|channel|channels)(\/|$)/.test(path)) {
            return 'playlist';
        }
        return 'single';
    }

    function updatePlaylistGuard() {
        const kind = classifyPlaylistUrl($('#url').val());
        const scopeField = $('#playlist-scope-field');
        const badge = $('#playlist-guard-badge');
        const select = $('#playlist-mode');
        const needsScope = kind !== 'single';
        const bulkOnly = kind === 'playlist' || kind === 'channel';

        scopeField.prop('hidden', !needsScope);
        badge.prop('hidden', !needsScope);
        select.find('option[value="single"]').prop('disabled', bulkOnly);
        if (!needsScope) {
            select.val('single');
        } else if (kind !== lastPlaylistKind) {
            select.val(kind === 'video_playlist' ? 'single' : '');
        }
        if (needsScope) {
            $('#download-options').prop('open', true);
        }
        lastPlaylistKind = kind;
        return kind;
    }

    function setupBookmarklet() {
        const link = $('#bookmarklet-link');
        const api = window.YDLNAS_BOOKMARKLET;
        const href = api ? api.source(window.location.origin) : '';
        if (!link.length || !href) {
            link.closest('.bookmarklet-field').prop('hidden', true);
            return;
        }
        link.attr('href', href);
    }

    function loadPreferences() {
        $.ajax({
            method: 'GET',
            url: '/youtube-dl/preferences',
            dataType: 'json',
            success: function(response) {
                if (response && response.success) {
                    $('#share-default-profile').val(response.share_profile || 'best');
                }
            }
        });
    }

    function saveShareProfile(profile) {
        $.ajax({
            method: 'POST',
            url: '/youtube-dl/preferences',
            data: JSON.stringify({ share_profile: profile }),
            dataType: 'json',
            contentType: 'application/json',
            success: function(response) {
                if (response && response.success) {
                    addMessage(translate('message.share_profile_saved'), 'success');
                } else {
                    addMessage(getResponseMessage(response, translate('message.preference_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.preference_failed')), 'error');
            }
        });
    }

    function setCookiesBusy(busy) {
        const mounted = $('#cookies-management').attr('data-mode') === 'mounted';
        $('#cookies-file').prop('disabled', busy || mounted);
        $('#cookies-delete').prop('disabled', busy);
        $('#cookies-upload-label').attr('aria-disabled', busy || mounted ? 'true' : 'false');
    }

    function renderCookiesStatus(status) {
        status = status || {};
        const management = $('#cookies-management');
        const mode = status.mode || 'none';
        const mounted = mode === 'mounted';
        const managed = mode === 'managed';
        let statusKey = 'composer.cookies_not_configured';
        let state = 'empty';

        if (status.configured && status.readable) {
            statusKey = mounted ? 'composer.cookies_mounted_ready' : 'composer.cookies_managed_ready';
            state = 'ready';
        } else if (status.configured) {
            statusKey = 'composer.cookies_unavailable';
            state = 'unavailable';
        }

        management.attr('data-state', state).attr('data-mode', mode);
        $('#cookies-status').text(translate(statusKey));
        $('#cookies-mounted-hint').prop('hidden', !mounted);
        $('#cookies-upload-label').prop('hidden', mounted);
        $('#cookies-file').prop('disabled', mounted);
        $('#cookies-delete').prop('hidden', !managed);
        $('#cookies-upload-text').text(translate(managed ? 'composer.cookies_replace' : 'composer.cookies_upload'));
        management.data('max-bytes', Number(status.max_bytes) || 0);
    }

    function loadCookiesStatus() {
        $.ajax({
            method: 'GET',
            url: '/youtube-dl/cookies',
            dataType: 'json',
            success: function(response) {
                if (response && response.success) {
                    renderCookiesStatus(response.status);
                }
            },
            error: function() {
                renderCookiesStatus({ configured: true, readable: false, mode: 'error' });
            }
        });
    }

    function uploadCookiesFile(file) {
        if (!file) {
            return;
        }
        const maxBytes = Number($('#cookies-management').data('max-bytes')) || 0;
        if (maxBytes && file.size > maxBytes) {
            addMessage(translate('server.cookies_file_too_large'), 'error');
            return;
        }

        const data = new FormData();
        data.append('cookies_file', file);
        setCookiesBusy(true);
        $.ajax({
            method: 'POST',
            url: '/youtube-dl/cookies',
            data: data,
            dataType: 'json',
            processData: false,
            contentType: false,
            success: function(response) {
                if (response && response.success) {
                    renderCookiesStatus(response.status);
                    addMessage(translate('message.cookies_uploaded'), 'success');
                } else {
                    addMessage(getResponseMessage(response, translate('message.cookies_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.cookies_failed')), 'error');
            },
            complete: function() {
                setCookiesBusy(false);
            }
        });
    }

    function deleteManagedCookies() {
        setCookiesBusy(true);
        $.ajax({
            method: 'DELETE',
            url: '/youtube-dl/cookies',
            dataType: 'json',
            success: function(response) {
                if (response && response.success) {
                    renderCookiesStatus(response.status);
                    addMessage(translate('message.cookies_deleted'), 'success');
                } else {
                    addMessage(getResponseMessage(response, translate('message.cookies_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.cookies_failed')), 'error');
            },
            complete: function() {
                setCookiesBusy(false);
            }
        });
    }

    function loadHistoryPrefs() {
        const defaults = {
            sort: 'date-desc',
            status: 'all',
            type: 'all',
            search: '',
            view: 'list'
        };

        try {
            const savedPrefs = localStorage.getItem('historyPrefs');
            const prefs = savedPrefs ? Object.assign(defaults, JSON.parse(savedPrefs)) : defaults;
            prefs.view = prefs.view === 'grid' ? 'grid' : 'list';
            return prefs;
        } catch (error) {
            console.error("Failed to load history prefs:", error);
            return defaults;
        }
    }

    function cacheHistory(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // A large library or a private browser can exhaust local storage.
            // Keep processing the live queue even when the cache is unavailable.
        }
    }

    function saveHistoryPrefs() {
        cacheHistory('historyPrefs', historyPrefs);
    }

    function resetHistoryPaging() {
        currentHistoryPage = 1;
    }

    function applyHistorySearch() {
        if (subtitleSearchUI.active()) {
            subtitleSearchUI.search();
            return;
        }
        historyPrefs.search = $('#history-search').val();
        resetHistoryPaging();
        saveHistoryPrefs();
        renderHistory();
    }

    function applyHistoryPrefsToControls() {
        $('#history-search').val(historyPrefs.search);
        $('#history-sort').val(historyPrefs.sort);
        $('#history-status-filter').val(historyPrefs.status);
        $('.history-type-option').removeClass('is-active').attr('aria-pressed', 'false');
        $(`.history-type-option[data-history-type="${historyPrefs.type}"]`).addClass('is-active').attr('aria-pressed', 'true');
        $('.history-view-btn').removeClass('is-active').attr('aria-pressed', 'false');
        $(`.history-view-btn[data-history-view="${historyPrefs.view}"]`).addClass('is-active').attr('aria-pressed', 'true');
        $('.download-history').toggleClass('history-view-grid', historyPrefs.view === 'grid');
    }

    function updateConnectionStatus(label, state) {
        const chip = $('#connection-status');
        chip.text(label);
        chip.removeClass('status-completed status-failed status-pending');
        chip.addClass(state === 'completed' ? 'status-completed' : state === 'failed' ? 'status-failed' : 'status-pending');
    }

    function saveLocalState() {
        const state = {
            downloadHistory: getDownloadHistory(),
            lastUpdate: Date.now()
        };
        cacheHistory('downloadState', state);
    }

    function restoreLocalState() {
        try {
            const savedState = localStorage.getItem('downloadState');
            if (savedState) {
                const state = JSON.parse(savedState);

                if (Date.now() - state.lastUpdate < 24 * 60 * 60 * 1000) {
                    restoreDownloadHistory(state.downloadHistory);
                }
            }
        } catch (error) {
            console.error("Failed to restore local state:", error);
        }
    }

    function getDownloadHistory() {
        return historyItems.slice();
    }

    function restoreDownloadHistory(history) {
        historyItems = (history || []).map(normalizeHistoryItem);
        renderHistory();
        if (historyItems.length > 0) {
            $(".table-responsive").show();
            thdYn = true;
        }
    }

    function generateUuid() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    function normalizeHistoryItem(item) {
        const normalized = Object.assign({
            uuid: generateUuid(),
            timestamp: '',
            url: '',
            resolution: '',
            channel: '',
            title: '',
            thumbnail: '',
            thumbnail_file: '',
            thumbnail_file_exists: false,
            thumbnail_local_url: '',
            duration_seconds: 0,
            status: 'unknown',
            failure_code: '',
            filepath: '',
            filename: '',
            file_exists: false,
            file_size_bytes: 0,
            download_type: '',
            progress: 0,
            source: 'history',
            metadata_status: ''
        }, item || {});

        if (!normalized.uuid) {
            normalized.uuid = generateUuid();
        }
        if (!normalized.download_type) {
            normalized.download_type = getHistoryType(normalized.resolution);
        }
        if (!normalized.source) {
            normalized.source = 'history';
        }
        if (!normalized.metadata_status) {
            normalized.metadata_status = normalized.source === 'mounted_folder' || normalized.status === 'file_only' ? 'missing' : 'saved';
        }
        if (!normalized.status) {
            normalized.status = 'unknown';
        }
        return normalized;
    }

    function upsertHistoryItem(item, append) {
        const normalized = normalizeHistoryItem(item);
        const index = historyItems.findIndex((historyItem) => historyItem.uuid === normalized.uuid);

        if (index >= 0) {
            historyItems[index] = normalized;
        } else if (append) {
            historyItems.push(normalized);
        } else {
            historyItems.unshift(normalized);
        }
    }

    function removeHistoryItem(uuid) {
        historyItems = historyItems.filter((item) => item.uuid !== uuid);
    }

    function renderHistory() {
        const filterCount = Number(historyPrefs.sort !== 'date-desc') + Number(historyPrefs.status !== 'all') + Number(historyPrefs.type !== 'all');
        $('#history-filter-count').text(filterCount ? '(' + filterCount + ')' : '');
        if (requestedHistoryUuid && historyItems.some((item) => item.uuid === requestedHistoryUuid)) {
            historyPrefs.search = '';
            historyPrefs.type = 'all';
            historyPrefs.status = 'all';
            applyHistoryPrefsToControls();
            selectedHistoryUuid = requestedHistoryUuid;
            historyOverviewOpen = true;
            const index = getFilteredHistoryItems().findIndex((item) => item.uuid === requestedHistoryUuid);
            currentHistoryPage = Math.floor(index / historyPageSize) + 1;
            requestedHistoryUuid = '';
            if (isCompactHistoryDrawer()) {
                focusHistoryDrawerControl('#close-detail');
            }
        }
        const filteredItems = getFilteredHistoryItems();
        const totalPages = getHistoryTotalPages(filteredItems.length);
        currentHistoryPage = clampHistoryPage(currentHistoryPage, totalPages);
        const startIndex = (currentHistoryPage - 1) * historyPageSize;
        const endIndex = startIndex + historyPageSize;
        const visibleItems = filteredItems.slice(startIndex, endIndex);
        const body = $("#completeInfo");
        const cards = $("#history-card-list");
        const grid = $("#history-grid");
        const pager = $("#history-pager");
        const rangeStart = filteredItems.length > 0 ? startIndex + 1 : 0;
        const rangeEnd = Math.min(endIndex, filteredItems.length);
        const resultLabel = filteredItems.length === historyItems.length ?
            translate('history.result_all', { start: rangeStart, end: rangeEnd, total: historyItems.length }) :
            translate('history.result_matching', { start: rangeStart, end: rangeEnd, total: filteredItems.length });
        $('#history-result-count').text(filteredItems.length ? resultLabel : '');
        $('#clear-history').prop('hidden', historyItems.length === 0);

        function showEmptyLibrary(noMatches) {
            const content = renderEmptyCard(noMatches);
            body.html(`<tr><td colspan="${emptyColspan}" class="empty-state">${content}</td></tr>`);
            cards.html(content);
            grid.html(content);
            pager.empty();
        }

        if (historyItems.length === 0) {
            showEmptyLibrary(false);
            renderDetailDrawer(null);
            return;
        }

        if (filteredItems.length === 0) {
            showEmptyLibrary(true);
            const selected = subtitleSearchUI.active() && historyItems.find((item) => item.uuid === selectedHistoryUuid);
            if (selected) {
                renderDetailDrawer(selected);
            } else if (!historyItems.some((item) => item.uuid === selectedHistoryUuid)) {
                renderDetailDrawer(null);
            }
            $(".table-responsive").show();
            return;
        }

        body.html(visibleItems.map(renderHistoryRow).join(''));
        cards.html(visibleItems.map(renderHistoryCard).join(''));
        grid.html(visibleItems.map(renderHistoryGridCard).join(''));
        bindHistoryGridImages();
        renderHistoryPager(filteredItems.length, totalPages);
        $(".table-responsive").show();
        if (selectedHistoryUuid) {
            const selected = (subtitleSearchUI.active() ? historyItems : visibleItems).find((item) => item.uuid === selectedHistoryUuid);
            if (!selected) {
                selectedHistoryUuid = null;
            }
            renderDetailDrawer(selected || null);
        } else {
            renderDetailDrawer(null);
        }
    }

    function getHistoryTotalPages(totalCount) {
        return Math.max(1, Math.ceil(totalCount / historyPageSize));
    }

    function clampHistoryPage(page, totalPages) {
        const pageNumber = Number(page) || 1;
        return Math.min(Math.max(pageNumber, 1), totalPages);
    }

    function getHistoryPageItems(totalPages) {
        if (totalPages <= 7) {
            return Array.from({ length: totalPages }, function(_, index) {
                return index + 1;
            });
        }

        const pages = [1];
        const startPage = Math.max(2, currentHistoryPage - 1);
        const endPage = Math.min(totalPages - 1, currentHistoryPage + 1);

        if (startPage > 2) {
            pages.push('ellipsis-start');
        }

        for (let page = startPage; page <= endPage; page++) {
            pages.push(page);
        }

        if (endPage < totalPages - 1) {
            pages.push('ellipsis-end');
        }

        pages.push(totalPages);
        return pages;
    }

    function renderHistoryPager(totalCount, totalPages) {
        const pager = $("#history-pager");
        if (totalCount <= historyPageSize) {
            pager.empty();
            return;
        }

        const pageItems = getHistoryPageItems(totalPages).map(function(page) {
            if (typeof page === 'string') {
                return '<span class="history-page-ellipsis" aria-hidden="true">...</span>';
            }

            const activeClass = page === currentHistoryPage ? 'is-active' : '';
            const currentAttr = page === currentHistoryPage ? ' aria-current="page"' : '';
            return `
                <button type="button" class="history-page-btn ${activeClass}" data-page="${page}"${currentAttr}>
                    ${page}
                </button>
            `;
        }).join('');

        pager.html(`
            <button type="button" class="history-page-nav" data-page="${currentHistoryPage - 1}" ${currentHistoryPage === 1 ? 'disabled' : ''}>${escapeHtml(translate('history.previous'))}</button>
            <div class="history-page-list" aria-label="${escapeAttr(translate('history.pages_label'))}">
                ${pageItems}
            </div>
            <button type="button" class="history-page-nav" data-page="${currentHistoryPage + 1}" ${currentHistoryPage === totalPages ? 'disabled' : ''}>${escapeHtml(translate('history.next'))}</button>
            <span class="history-page-summary">${escapeHtml(translate('history.page_summary', { current: currentHistoryPage, total: totalPages }))}</span>
        `);
    }

    function getFilteredHistoryItems() {
        const searchText = (historyPrefs.search || '').toLowerCase().trim();
        const filtered = historyItems.filter((item) => {
            const failedStatuses = ['failed', 'error', 'canceled'];
            const statusMatches = historyPrefs.status === 'all'
                || item.status === historyPrefs.status
                || (historyPrefs.status === 'failed' && failedStatuses.indexOf(item.status) >= 0);
            const typeMatches = historyPrefs.type === 'all' || item.download_type === historyPrefs.type;
            const searchTarget = `${item.title || ''} ${item.channel || ''} ${item.filename || ''} ${item.relative_path || ''} ${getMetadataStatusText(item)}`.toLowerCase();
            const searchMatches = !searchText || searchTarget.indexOf(searchText) >= 0;
            return statusMatches && typeMatches && searchMatches;
        });

        return filtered.sort((a, b) => {
            if (historyPrefs.sort === 'date-asc') {
                return getTimestampValue(a.timestamp) - getTimestampValue(b.timestamp);
            }
            if (historyPrefs.sort === 'title-asc') {
                return (a.title || '').localeCompare(b.title || '');
            }
            if (historyPrefs.sort === 'title-desc') {
                return (b.title || '').localeCompare(a.title || '');
            }
            if (historyPrefs.sort === 'channel-asc') {
                return (a.channel || '').localeCompare(b.channel || '');
            }
            if (historyPrefs.sort === 'channel-desc') {
                return (b.channel || '').localeCompare(a.channel || '');
            }
            if (historyPrefs.sort === 'quality-asc') {
                return (a.resolution || '').localeCompare(b.resolution || '');
            }
            if (historyPrefs.sort === 'quality-desc') {
                return (b.resolution || '').localeCompare(a.resolution || '');
            }
            if (historyPrefs.sort === 'status-asc') {
                return (a.status || '').localeCompare(b.status || '');
            }
            if (historyPrefs.sort === 'status-desc') {
                return (b.status || '').localeCompare(a.status || '');
            }
            return getTimestampValue(b.timestamp) - getTimestampValue(a.timestamp);
        });
    }

    function libraryIcon(name) {
        return `<svg class="harbor-icon" aria-hidden="true"><use href="/youtube-dl/static/images/icons.svg#${name}"/></svg>`;
    }

    function mediaKind(item) {
        const type = item.download_type || getHistoryType(item.resolution);
        return ['video', 'audio', 'subtitle'].includes(type) ? type : 'file';
    }

    function mediaTile(item) {
        return `<span class="media-tile icon-${mediaKind(item)}" aria-hidden="true"></span>`;
    }

    function renderHistoryRow(item) {
        const icon = mediaKind(item);
        const safeUuid = escapeAttr(item.uuid);
        const safeTitle = escapeAttr(item.title || translate('common.untitled'));
        const safeChannel = escapeAttr(item.channel || translate('common.unknown'));
        const safeTimestamp = escapeAttr(item.timestamp || '');
        const titleText = escapeHtml(item.title || translate('common.untitled'));
        const channelText = escapeHtml(item.channel || translate('common.unknown'));
        const resolutionText = escapeHtml(getResolutionText(item.resolution));
        const typeText = escapeHtml(getDownloadTypeText(item.download_type || getHistoryType(item.resolution)));
        const dateText = formatTimestamp(item.timestamp);
        const statusText = escapeHtml(getStatusText(item.status));
        const sizeText = formatFileSize(item);
        const titleElement = `<button type="button" class="video-title library-title-button" data-library-item="${safeUuid}" title="${safeTitle}">${titleText}</button>`;
        const metadataLine = !isMountedFile(item) && item.channel ? `<span class="library-channel">${channelText}</span>` : '';
        const selectedClass = item.uuid === selectedHistoryUuid ? 'is-selected' : '';

        return `
            <tr class="history-row ${selectedClass}" data-uuid="${safeUuid}" tabindex="0">
                <td><div class="library-title-cell">${mediaTile(item)}<div class="title-stack">${titleElement}${metadataLine}</div></div></td>
                <td><span class="download-date" title="${safeTimestamp}">${dateText}</span>${isMountedFile(item) ? `<span class="library-date-kind">${escapeHtml(translate('search.modified'))}</span>` : ''}</td>
                <td>
                    <span class="type-tag type-${icon}">${libraryIcon(icon)}${typeText}</span>
                    ${item.resolution && item.resolution !== 'mounted' && item.resolution !== icon ? `<span class="resolution-tag ${getResolutionClass(item.resolution)}">${resolutionText}</span>` : ''}
                </td>
                <td><span class="${isMountedFile(item) ? 'library-local-status' : 'status-tag ' + getStatusClass(item.status)}">${!isMountedFile(item) && item.status === 'completed' ? libraryIcon('check') : ''}${statusText}</span></td>
                <td><span class="file-size ${item.file_exists ? '' : 'file-missing'}">${sizeText}</span></td>
                <td class="actions-cell">${renderActionButtons(item, 'row')}</td>
            </tr>
        `;
    }

    function renderHistoryCard(item) {
        const safeUuid = escapeAttr(item.uuid);
        const titleText = escapeHtml(item.title || translate('common.untitled'));
        const channelText = escapeHtml(item.channel || translate('common.unknown'));
        const resolutionText = escapeHtml(getResolutionText(item.resolution));
        const typeText = escapeHtml(getDownloadTypeText(item.download_type || getHistoryType(item.resolution)));
        const statusText = escapeHtml(getStatusText(item.status));
        const metadataSourceLine = renderMetadataSourceLine(item);
        const resolutionBadge = item.resolution === 'mounted' || item.resolution === mediaKind(item) ? '' :
            `<span class="resolution-tag ${getResolutionClass(item.resolution)}">${resolutionText}</span>`;
        const selectedClass = item.uuid === selectedHistoryUuid ? 'is-selected' : '';

        return `
            <article class="history-card ${selectedClass}" data-uuid="${safeUuid}" tabindex="0">
                ${mediaTile(item)}
                <div class="history-card-main">
                    <div class="history-card-topline">
                        <span class="download-date">${formatTimestamp(item.timestamp)}</span>
                        <span class="status-tag ${getStatusClass(item.status)}">${statusText}</span>
                    </div>
                    <h3>${titleText}</h3>
                    ${!isMountedFile(item) && item.channel ? `<p>${channelText}</p>` : ''}
                </div>
                <div class="history-card-footer">
                    <div class="history-card-tags">
                        <span class="type-tag type-${escapeAttr(item.download_type)}">${typeText}</span>
                        ${resolutionBadge}
                        <span class="file-size ${item.file_exists ? '' : 'file-missing'}">${formatFileSize(item)}</span>
                    </div>
                    <div class="history-card-actions">${renderActionButtons(item, 'card')}</div>
                </div>
            </article>
        `;
    }

    function renderHistoryGridCard(item) {
        const safeUuid = escapeAttr(item.uuid);
        const titleText = escapeHtml(item.title || item.filename || translate('common.untitled'));
        const channelText = escapeHtml(item.channel || (isMountedFile(item) ? translate('detail.mounted_folder') : translate('common.unknown')));
        const typeText = escapeHtml(getDownloadTypeText(item.download_type || getHistoryType(item.resolution)));
        const thumbnailUrl = getSafeThumbnailUrl(item.thumbnail_local_url || item.thumbnail);
        const selectedClass = item.uuid === selectedHistoryUuid ? 'is-selected' : '';
        const durationText = formatDuration(item.duration_seconds);
        const visual = `
            <span class="history-grid-fallback" aria-hidden="true">
                ${mediaTile(item)}
            </span>
            ${thumbnailUrl ? `<img src="${escapeAttr(thumbnailUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        `;
        const durationBadge = durationText ? `<span class="history-grid-duration">${durationText}</span>` : '';
        const resolutionBadge = item.resolution === 'mounted' ? '' :
            `<span class="resolution-tag ${getResolutionClass(item.resolution)}">${escapeHtml(getResolutionText(item.resolution))}</span>`;

        return `
            <article class="history-grid-card ${selectedClass}" data-uuid="${safeUuid}" tabindex="0">
                <div class="history-grid-media media-${mediaKind(item)} ${thumbnailUrl ? '' : 'history-grid-placeholder'}">
                    ${visual}
                    ${durationBadge}
                    <span class="history-grid-type type-${escapeAttr(item.download_type)}">${typeText}</span>
                </div>
                <div class="history-grid-body">
                    <h3 title="${escapeAttr(item.title || item.filename || translate('common.untitled'))}">${titleText}</h3>
                    ${!isMountedFile(item) && item.channel ? `<p title="${escapeAttr(item.channel)}">${channelText}</p>` : ''}
                    <div class="history-grid-meta">
                        <span>${formatTimestamp(item.timestamp)}</span>
                        <span>${formatFileSize(item)}</span>
                    </div>
                    <div class="history-grid-footer">
                        <div class="history-grid-badges">
                            ${resolutionBadge}
                        </div>
                        <div class="history-grid-actions">${renderActionButtons(item, 'grid')}</div>
                    </div>
                </div>
            </article>
        `;
    }

    function getSafeThumbnailUrl(value) {
        return window.YDLNAS_MEDIA_UI.safeThumbnailUrl(value);
    }

    function bindHistoryGridImages() {
        $('#history-grid .history-grid-media img')
            .off('.historyGrid')
            .on('load.historyGrid', function() {
                $(this).show().closest('.history-grid-media').removeClass('history-grid-placeholder');
            })
            .on('error.historyGrid', function() {
                $(this).hide().closest('.history-grid-media').addClass('history-grid-placeholder');
            })
            .each(function() {
                if (this.complete) {
                    $(this).trigger(this.naturalWidth > 0 ? 'load.historyGrid' : 'error.historyGrid');
                }
            });
    }

    function getMediaPlaceholderIcon(type) {
        if (type === 'audio') {
            return 'glyphicon-music';
        }
        if (type === 'subtitle') {
            return 'glyphicon-subtitles';
        }
        if (type === 'video') {
            return 'glyphicon-film';
        }
        return 'glyphicon-file';
    }

    function formatDuration(value) {
        const totalSeconds = Math.max(0, Math.floor(Number(value) || 0));
        if (!totalSeconds) {
            return '';
        }
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        return hours > 0 ?
            `${hours}:${pad2(minutes)}:${pad2(seconds)}` :
            `${minutes}:${pad2(seconds)}`;
    }

    function renderEmptyCard(noMatches) {
        const key = noMatches ? 'history.no_matches' : 'history.no_files';
        const action = noMatches
            ? `<button type="button" class="empty-reset">${libraryIcon('refresh')}${escapeHtml(translate('history.reset'))}</button>`
            : `<a href="#url">${libraryIcon('plus')}${escapeHtml(translate('composer.heading'))}</a>`;
        return `
            <div class="history-empty-card">
                <span class="media-tile" aria-hidden="true"></span>
                <strong>${escapeHtml(translate(key))}</strong>
                <p>${escapeHtml(translate(key + '_hint'))}</p>
                ${action}
            </div>
        `;
    }

    function getDownloadHref(item) {
        return window.YDLNAS_MEDIA_UI.fileHref(item, false);
    }

    function getPreviewHref(item) {
        return window.YDLNAS_MEDIA_UI.fileHref(item, true);
    }

    function isMountedFile(item) {
        return item.source === 'mounted_folder' || item.metadata_status === 'missing' || item.status === 'file_only';
    }

    function getMetadataStatusText(item) {
        return isMountedFile(item) ? translate('history.no_metadata') : translate('history.saved_metadata');
    }

    function renderMetadataBadge(item) {
        if (!isMountedFile(item)) {
            return '';
        }

        return `<span class="metadata-badge metadata-missing">${escapeHtml(translate('history.no_metadata'))}</span>`;
    }

    function renderMetadataLine(item) {
        if (!isMountedFile(item)) {
            return '';
        }

        return `
            <div class="history-meta-line">
                ${renderMetadataBadge(item)}
                <span>${escapeHtml(translate('history.scanned_from'))}</span>
            </div>
        `;
    }

    function renderMetadataSourceLine(item) {
        if (!isMountedFile(item)) {
            return '';
        }

        return `<div class="history-meta-line history-card-meta-line"><span>${escapeHtml(translate('history.scanned_from'))}</span></div>`;
    }

    function renderFailureGuidance(item) {
        if (!item || (item.status !== 'failed' && item.status !== 'error')) {
            return '';
        }
        const supportedCodes = [
            'storage_full', 'storage_permission', 'auth_required', 'rate_limited',
            'format_unavailable', 'unsupported_url', 'network', 'postprocessing',
            'extractor', 'source_blocked', 'unknown'
        ];
        const code = supportedCodes.indexOf(item.failure_code) >= 0 ? item.failure_code : 'unknown';
        const key = escapeAttr(item.uuid);
        const action = code === 'auth_required' ? `<button type="button" class="btn btn-default failure-cookies">${escapeHtml(translate('failure.open_cookies'))}</button>` :
            code === 'format_unavailable' ? `<button type="button" class="btn btn-default failure-profile" data-uuid="${key}">${escapeHtml(translate('failure.change_profile'))}</button>` : '';
        return `
            <div class="failure-guidance">
                <span class="glyphicon glyphicon-exclamation-sign" aria-hidden="true"></span>
                <div>
                    <strong>${escapeHtml(translate(`failure.${code}.reason`))}</strong>
                    <p>${escapeHtml(translate(`failure.${code}.action`))}</p>
                    <div class="failure-actions">${action}
                        <button type="button" class="btn btn-default failure-diagnostics" data-uuid="${key}"><span class="glyphicon glyphicon-copy" aria-hidden="true"></span> ${escapeHtml(translate('failure.copy_diagnostics'))}</button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderActionButtons(item, context) {
        const safeUuid = escapeAttr(item.uuid);
        const isDetail = context === 'detail' || context === 'menu';
        const mountedFile = isMountedFile(item);
        const canRetry = !mountedFile && item.url && item.resolution && (item.status === 'failed' || item.status === 'error' || item.status === 'canceled');
        const canPreview = item.file_exists && (item.download_type === 'video' || item.download_type === 'audio');
        const canAnalyzeSubtitle = item.file_exists && item.download_type === 'subtitle';
        const previewButton = canPreview ? `
            <button class="action-btn action-preview" data-uuid="${safeUuid}" title="${escapeAttr(translate('action.preview_title'))}">
                <span class="glyphicon glyphicon-play"></span>${isDetail ? `<span>${escapeHtml(translate('action.preview'))}</span>` : ''}
            </button>` : '';
        const subtitleQaButton = canAnalyzeSubtitle ? `
            <button class="action-btn action-subtitle-qa" data-uuid="${safeUuid}" title="${escapeAttr(translate('action.subtitle_qa_title'))}">
                <span class="glyphicon glyphicon-check"></span>${isDetail ? `<span>${escapeHtml(translate('action.subtitle_qa'))}</span>` : ''}
            </button>` : '';
        const transcriptButton = canAnalyzeSubtitle ? `<button type="button" class="action-btn action-transcript" data-uuid="${safeUuid}" title="${escapeAttr(translate('search.read'))}" aria-label="${escapeAttr(translate('search.read'))}"><span class="glyphicon glyphicon-align-left" aria-hidden="true"></span>${isDetail ? `<span>${escapeHtml(translate('search.read'))}</span>` : ''}</button>` : '';
        const downloadButton = item.file_exists ? `
            <a class="action-btn action-download" href="${getDownloadHref(item)}" download title="${escapeAttr(translate('action.download_title'))}">
                ${libraryIcon('download')}${isDetail ? `<span>${escapeHtml(translate('action.download'))}</span>` : ''}
            </a>` : '';
        const fileDeleteTitle = mountedFile ? translate('action.delete_mounted_title') : translate('action.delete_file_title');
        const retryButton = canRetry ? `
            <button class="action-btn action-retry" data-uuid="${safeUuid}" title="${escapeAttr(translate('action.retry_title'))}">
                <span class="glyphicon glyphicon-repeat"></span>${isDetail ? `<span>${escapeHtml(translate('action.retry'))}</span>` : ''}
            </button>` : '';
        const fileDeleteButton = item.file_exists ? `
            <button class="action-btn action-file-delete" data-uuid="${safeUuid}" title="${escapeAttr(fileDeleteTitle)}">
                <span class="glyphicon glyphicon-remove"></span>${isDetail ? `<span>${escapeHtml(translate('action.delete_file'))}</span>` : ''}
            </button>` : '';
        const historyDeleteButton = !mountedFile ? `
                <button class="action-btn action-history-delete" data-uuid="${safeUuid}" title="${escapeAttr(translate('action.delete_history_title'))}">
                    <span class="glyphicon glyphicon-trash"></span>${isDetail ? `<span>${escapeHtml(translate('action.delete_history'))}</span>` : ''}
                </button>` : '';
        const detailClass = context === 'detail' ? ' detail-action-group' : '';
        const moreButton = context !== 'menu' && (fileDeleteButton || historyDeleteButton || subtitleQaButton) ? `
            <button type="button" class="action-btn action-more" data-uuid="${safeUuid}" title="${escapeAttr(translate('action.more'))}" aria-label="${escapeAttr(translate('action.more'))}" aria-haspopup="dialog">
                <span class="glyphicon glyphicon-option-horizontal" aria-hidden="true"></span>
            </button>` : '';

        return `
            <div class="action-group${detailClass}">
                ${previewButton}
                ${transcriptButton}
                ${context === 'menu' ? subtitleQaButton : ''}
                ${downloadButton}
                ${retryButton}
                ${context === 'menu' ? historyDeleteButton + fileDeleteButton : moreButton}
            </div>
        `;
    }

    function selectHistoryItem(uuid) {
        selectedHistoryUuid = uuid;
        historyOverviewOpen = true;
        renderHistory();
        if (isCompactHistoryDrawer()) {
            focusHistoryDrawerControl('#close-detail');
        }
    }

    function isCompactHistoryDrawer() {
        return !!(window.matchMedia && window.matchMedia(historyDrawerMedia).matches);
    }

    function focusHistoryDrawerControl(selector) {
        window.requestAnimationFrame(function() {
            const control = document.querySelector(selector);
            if (control) {
                control.focus();
            }
        });
    }

    function syncHistoryDrawerChrome(hasItem) {
        const compact = isCompactHistoryDrawer();
        const visible = hasItem || !compact || historyOverviewOpen;
        const drawer = $('#history-detail-drawer');
        if (visible && !$('body').hasClass('history-drawer-open')) {
            historyDrawerReturnFocus = document.activeElement;
        }
        drawer.attr('aria-hidden', visible ? 'false' : 'true');
        drawer.toggleClass('detail-has-item', hasItem);
        drawer.toggleClass('detail-is-overview', !hasItem);
        drawer.toggleClass('detail-overview-open', !hasItem && compact && historyOverviewOpen);
        drawer.attr('role', compact ? 'dialog' : 'complementary');
        if (compact) {
            drawer.attr('aria-modal', 'true');
        } else {
            drawer.removeAttr('aria-modal');
        }
        $('#history-detail-backdrop').prop('hidden', !(compact && visible));
        $('#history-insights-toggle').attr('aria-expanded', compact && visible ? 'true' : 'false');
        $('body').toggleClass('history-drawer-open', compact && visible);
    }

    function formatInsightCount(value) {
        const count = Math.max(0, Number(value) || 0);
        try {
            return new Intl.NumberFormat(appLocale(), { maximumFractionDigits: 0 }).format(count);
        } catch (error) {
            return String(count);
        }
    }

    function formatInsightDay(timestamp) {
        const date = new Date(timestamp);
        try {
            return new Intl.DateTimeFormat(appLocale(), { month: 'short', day: 'numeric' }).format(date);
        } catch (error) {
            return `${date.getMonth() + 1}/${date.getDate()}`;
        }
    }

    function getHistoryInsights() {
        const helper = window.YDLNAS_HISTORY_INSIGHTS;
        if (helper && typeof helper.aggregate === 'function') {
            return helper.aggregate(historyItems, new Date());
        }
        return {
            storedFiles: 0,
            storedBytes: 0,
            recentCompleted: 0,
            failedJobs: 0,
            completed14: 0,
            activityDays: [],
            typeTotals: {},
            failureReasons: []
        };
    }

    function renderInsightActivity(insights) {
        const days = insights.activityDays || [];
        const maxCount = Math.max.apply(null, [1].concat(days.map(function(day) { return day.count; })));
        const bars = days.map(function(day) {
            const height = day.count > 0 ? Math.max(8, Math.round((day.count / maxCount) * 100)) : 0;
            const date = formatInsightDay(day.timestamp);
            const tooltip = translate('history.insights_day_tooltip', {
                date: date,
                count: formatInsightCount(day.count)
            });
            return `
                <span class="insights-day" title="${escapeAttr(tooltip)}">
                    <span class="insights-day-count">${day.count > 0 ? formatInsightCount(day.count) : ''}</span>
                    <span class="insights-bar-track">
                        <span class="insights-bar-value" style="height: ${height}%"></span>
                    </span>
                </span>
            `;
        }).join('');
        const first = days.length ? formatInsightDay(days[0].timestamp) : '';
        const middle = days.length ? formatInsightDay(days[Math.floor(days.length / 2)].timestamp) : '';
        const last = days.length ? formatInsightDay(days[days.length - 1].timestamp) : '';

        return `
            <section class="insights-section" aria-labelledby="insights-activity-heading">
                <div class="insights-section-heading">
                    <h3 id="insights-activity-heading">${escapeHtml(translate('history.insights_activity_title'))}</h3>
                    <span>${escapeHtml(translate('history.insights_activity_summary', { count: formatInsightCount(insights.completed14) }))}</span>
                </div>
                <div class="insights-chart" role="img" aria-label="${escapeAttr(translate('history.insights_activity_label', { count: formatInsightCount(insights.completed14) }))}">
                    <div class="insights-chart-bars" aria-hidden="true">${bars}</div>
                    <div class="insights-chart-axis" aria-hidden="true">
                        <span>${escapeHtml(first)}</span>
                        <span>${escapeHtml(middle)}</span>
                        <span>${escapeHtml(last)}</span>
                    </div>
                </div>
            </section>
        `;
    }

    function renderInsightTypes(insights) {
        const totals = insights.typeTotals || {};
        const types = ['video', 'audio', 'subtitle'];
        if (totals.file && totals.file.count > 0) {
            types.push('file');
        }
        const denominator = insights.storedBytes > 0 ? insights.storedBytes : Math.max(1, insights.storedFiles);
        const icons = {
            video: 'glyphicon-facetime-video',
            audio: 'glyphicon-music',
            subtitle: 'glyphicon-subtitles',
            file: 'glyphicon-file'
        };
        const rows = types.map(function(type) {
            const total = totals[type] || { count: 0, bytes: 0 };
            const shareValue = insights.storedBytes > 0 ? total.bytes : total.count;
            const width = total.count > 0 ? Math.max(3, Math.round((shareValue / denominator) * 100)) : 0;
            const label = getDownloadTypeText(type);
            const summary = translate('history.insights_type_summary', {
                count: formatInsightCount(total.count),
                size: formatBytes(total.bytes)
            });
            return `
                <button type="button" class="insights-type-row insights-filter" data-history-type="${type}"
                        title="${escapeAttr(translate('history.insights_filter_title', { label: label }))}">
                    <span class="insights-type-copy">
                        <span class="insights-type-label">
                            <span class="glyphicon ${icons[type]}" aria-hidden="true"></span>
                            <strong>${escapeHtml(label)}</strong>
                        </span>
                        <small>${escapeHtml(summary)}</small>
                    </span>
                    <span class="insights-type-track" aria-hidden="true">
                        <span class="insights-type-value insights-type-${type}" style="width: ${width}%"></span>
                    </span>
                </button>
            `;
        }).join('');

        return `
            <section class="insights-section" aria-labelledby="insights-types-heading">
                <div class="insights-section-heading">
                    <h3 id="insights-types-heading">${escapeHtml(translate('history.insights_library_title'))}</h3>
                </div>
                <div class="insights-type-list">${rows}</div>
            </section>
        `;
    }

    function renderInsightFailures(insights) {
        const reasons = insights.failureReasons || [];
        if (!reasons.length) {
            return '';
        }
        const rows = reasons.map(function(reason) {
            const label = reason.code === 'canceled' ?
                translate('history.canceled') :
                translate(`failure.${reason.code}.reason`);
            return `
                <li>
                    <span>${escapeHtml(label)}</span>
                    <strong>${formatInsightCount(reason.count)}</strong>
                </li>
            `;
        }).join('');

        return `
            <section class="insights-section insights-failures" aria-labelledby="insights-failures-heading">
                <div class="insights-section-heading">
                    <h3 id="insights-failures-heading">${escapeHtml(translate('history.insights_failures_title'))}</h3>
                    <button type="button" class="insights-section-filter insights-filter" data-history-status="failed"
                            title="${escapeAttr(translate('history.insights_filter_failures'))}" aria-label="${escapeAttr(translate('history.insights_filter_failures'))}">
                        <span class="glyphicon glyphicon-filter" aria-hidden="true"></span>
                    </button>
                </div>
                <ul>${rows}</ul>
            </section>
        `;
    }

    function renderHistoryInsights() {
        const insights = getHistoryInsights();
        return `
            <article class="insights-panel">
                <button type="button" id="close-insights" class="detail-close insights-close" title="${escapeAttr(translate('history.insights_close'))}" aria-label="${escapeAttr(translate('history.insights_close'))}">
                    <span class="glyphicon glyphicon-remove" aria-hidden="true"></span>
                </button>
                <header class="insights-heading">
                    <span class="insights-scope"><span class="glyphicon glyphicon-stats" aria-hidden="true"></span>${escapeHtml(translate('history.insights_scope'))}</span>
                    <h2>${escapeHtml(translate('history.insights_title'))}</h2>
                    <p>${escapeHtml(translate('history.insights_description'))}</p>
                </header>
                <div class="insights-metrics" role="list">
                    <div role="listitem"><span>${escapeHtml(translate('history.insights_stored_files'))}</span><strong>${formatInsightCount(insights.storedFiles)}</strong></div>
                    <div role="listitem"><span>${escapeHtml(translate('history.insights_total_size'))}</span><strong>${escapeHtml(formatBytes(insights.storedBytes))}</strong></div>
                    <div role="listitem"><span>${escapeHtml(translate('history.insights_last_7_days'))}</span><strong>${formatInsightCount(insights.recentCompleted)}</strong></div>
                    <div role="listitem"><span>${escapeHtml(translate('history.insights_failed_jobs'))}</span><strong>${formatInsightCount(insights.failedJobs)}</strong></div>
                </div>
                ${renderInsightActivity(insights)}
                ${renderInsightTypes(insights)}
                ${renderInsightFailures(insights)}
                <p class="insights-note"><span class="glyphicon glyphicon-info-sign" aria-hidden="true"></span>${escapeHtml(translate('history.insights_note'))}</p>
            </article>
        `;
    }

    function renderDetailDrawer(item) {
        const drawer = $('#history-detail-drawer');
        if (!item) {
            drawer.html(renderHistoryInsights());
            syncHistoryDrawerChrome(false);
            return;
        }

        const typeText = escapeHtml(getDownloadTypeText(item.download_type || getHistoryType(item.resolution)));
        const statusText = escapeHtml(getStatusText(item.status));
        const url = item.url || '';
        const urlHtml = url ?
            `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>` :
            `<span class="muted">${escapeHtml(translate('detail.no_url'))}</span>`;
        const mountedFile = isMountedFile(item);
        const sourceText = mountedFile ? translate('detail.mounted_folder') : translate('detail.download_history');
        const metadataText = getMetadataStatusText(item);
        const metadataNotice = mountedFile ? `
            <div class="metadata-notice">
                <span class="glyphicon glyphicon-info-sign" aria-hidden="true"></span>
                <div>
                    <strong>${escapeHtml(translate('detail.no_metadata_heading'))}</strong>
                    <p>${escapeHtml(translate('detail.no_metadata_description'))}</p>
                </div>
            </div>
        ` : '';
        const failureGuidance = renderFailureGuidance(item);

        drawer.html(`
            <article class="detail-panel ${mountedFile ? 'detail-panel-mounted' : ''}" data-uuid="${escapeAttr(item.uuid)}">
                <button type="button" id="close-detail" class="detail-close" title="${escapeAttr(translate('preview.close'))}" aria-label="${escapeAttr(translate('preview.close'))}">
                    <span class="glyphicon glyphicon-remove" aria-hidden="true"></span>
                </button>
                <div class="detail-heading">
                    ${mediaTile(item)}
                    <div>
                        <span class="type-tag type-${escapeAttr(item.download_type)}">${typeText}</span>
                        <span class="status-tag ${getStatusClass(item.status)}">${statusText}</span>
                    </div>
                    <h2 title="${escapeAttr(item.title || translate('common.untitled'))}">${escapeHtml(item.title || translate('common.untitled'))}</h2>
                    ${!mountedFile && item.channel ? `<p>${escapeHtml(item.channel)}</p>` : ''}
                </div>
                <div class="detail-actions">${renderActionButtons(item, 'detail')}</div>
                ${failureGuidance}
                <dl class="detail-list">
                    ${renderDetailField(translate(mountedFile ? 'search.modified' : 'detail.downloaded'), formatTimestamp(item.timestamp), 'downloaded')}
                    ${item.duration_seconds ? renderDetailField(translate('detail.duration'), formatDuration(item.duration_seconds), 'duration') : ''}
                    ${item.resolution && item.resolution !== 'mounted' ? renderDetailField(translate('detail.resolution'), getResolutionText(item.resolution), 'resolution') : ''}
                    ${renderDetailField(translate('detail.size'), formatFileSize(item), 'size')}
                </dl>
                <section class="related-files" id="related-files" aria-label="${escapeAttr(translate('search.related'))}"></section>
                <details class="detail-technical">
                    <summary>${escapeHtml(translate('search.file_details'))}</summary>
                    <dl class="detail-list">
                    ${renderDetailField(translate('detail.filename'), item.filename || translate('detail.no_file'), 'filename')}
                    ${item.relative_path ? renderDetailField(translate('collections.relative_path'), item.relative_path, 'relative-path') : ''}
                    ${item.thumbnail_file_exists ? renderDetailField(translate('detail.thumbnail_file'), item.thumbnail_file, 'thumbnail-file') : ''}
                    ${renderDetailField(translate('detail.source'), sourceText, 'source')}
                    ${renderDetailField(translate('detail.metadata'), metadataText, 'metadata')}
                    ${renderDetailField(translate('detail.uuid'), item.uuid || '', 'uuid')}
                    </dl>
                    ${metadataNotice}
                </details>
                <div class="detail-url ${url ? '' : 'detail-url-empty'}">
                    <span>${escapeHtml(translate('detail.source_url'))}</span>
                    ${urlHtml}
                </div>
            </article>
        `);
        syncHistoryDrawerChrome(true);
        subtitleSearchUI.related(item.uuid);
    }

    function renderDetailField(label, value, key) {
        const fieldClass = key ? ` detail-field-${escapeAttr(key)}` : '';
        return `
            <div class="detail-field${fieldClass}">
                <dt>${escapeHtml(label)}</dt>
                <dd>${escapeHtml(value)}</dd>
            </div>
        `;
    }

    function dismissHistoryDrawer(restoreFocus) {
        selectedHistoryUuid = null;
        historyOverviewOpen = false;
        renderHistory();
        if (restoreFocus && isCompactHistoryDrawer()) {
            if (historyDrawerReturnFocus && document.contains(historyDrawerReturnFocus)) {
                historyDrawerReturnFocus.focus();
            } else {
                focusHistoryDrawerControl('#history-insights-toggle');
            }
        }
    }

    function trapHistoryDrawerFocus(event) {
        window.YDLNAS_MEDIA_UI.trapFocus(event, document.getElementById('history-detail-drawer'));
    }

    function applyInsightsFilter(type, status) {
        historyPrefs.type = type || 'all';
        historyPrefs.status = status || 'all';
        historyPrefs.search = '';
        selectedHistoryUuid = null;
        historyOverviewOpen = false;
        resetHistoryPaging();
        applyHistoryPrefsToControls();
        saveHistoryPrefs();
        renderHistory();
        if (isCompactHistoryDrawer()) {
            focusHistoryDrawerControl('#history-search');
        }
    }

    function getTimestampValue(timestamp) {
        const value = Date.parse(timestamp || '');
        return isNaN(value) ? 0 : value;
    }

    function formatTimestamp(timestamp) {
        if (!timestamp) {
            return translate('common.unknown');
        }

        const date = new Date(timestamp);
        if (isNaN(date.getTime())) {
            return timestamp;
        }

        try {
            return new Intl.DateTimeFormat(appLocale(), {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            }).format(date);
        } catch (error) {
            return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
        }
    }

    function pad2(value) {
        return String(value).padStart(2, '0');
    }

    function formatBytes(sizeValue) {
        return window.YDLNAS_MEDIA_UI.formatBytes(sizeValue, appLocale());
    }

    function formatFileSize(item) {
        if (!item.file_exists) {
            return item.filename ? translate('history.missing') : '-';
        }
        return formatBytes(item.file_size_bytes);
    }

    function getHistoryType(resolution) {
        resolution = resolution || '';
        if (resolution === 'mounted') {
            return 'file';
        }
        if (resolution.indexOf('audio') === 0) {
            return 'audio';
        }
        if (/^(vtt|srt)/.test(resolution)) {
            return 'subtitle';
        }
        return 'video';
    }

    function getDownloadTypeText(type) {
        const keyByType = {
            video: 'history.video',
            audio: 'history.audio',
            subtitle: 'history.subtitle',
            file: 'history.file'
        };
        return translate(keyByType[type] || 'history.file');
    }

    function getResolutionText(resolution) {
        if (resolution === 'compatible-mp4') {
            return translate('composer.compatible_mp4_short');
        }
        if (/^(vtt|srt)\|/.test(resolution)) {
            const [format, language] = resolution.split('|');
            return format.toUpperCase() + ' · ' + language.toUpperCase();
        }
        if (/^audio-(m4a|mp3|opus)$/.test(resolution)) {
            return resolution.slice(6).toUpperCase();
        }
        return resolution || translate('common.unknown');
    }

    function getResolutionClass(resolution) {
        resolution = resolution || '';
        if (resolution.indexOf('best') >= 0 || resolution.indexOf('compatible-mp4') >= 0 || resolution.indexOf('1080') >= 0 || resolution.indexOf('1440') >= 0 || resolution.indexOf('2160') >= 0) {
            return 'resolution-high';
        } else if (resolution.indexOf('720') >= 0) {
            return 'resolution-medium';
        } else if (resolution.indexOf('audio') >= 0) {
            return 'resolution-audio';
        } else if (/^(vtt|srt)/.test(resolution)) {
            return 'resolution-subtitle';
        } else if (resolution === 'mounted') {
            return 'resolution-file';
        } else {
            return 'resolution-low';
        }
    }

    function getStatusClass(status) {
        if (status === 'file_only') {
            return 'status-file';
        }
        if (status === 'completed') {
            return 'status-completed';
        }
        if (status === 'failed' || status === 'error') {
            return 'status-failed';
        }
        if (status === 'canceled') {
            return 'status-canceled';
        }
        return 'status-pending';
    }

    function getStatusText(status) {
        const keyByStatus = {
            file_only: 'history.mounted',
            completed: 'history.completed',
            failed: 'history.failed',
            error: 'history.error',
            canceled: 'history.canceled',
            canceling: 'history.status_canceling',
            pending: 'history.status_pending',
            queued: 'activity.queued',
            working: 'history.status_working',
            checking: 'history.status_checking',
            ready: 'history.status_ready',
            extracting_info: 'history.status_extracting_info',
            downloading: 'history.status_downloading',
            downloading_file: 'history.status_downloading',
            merging: 'history.status_merging'
        };
        return translate(keyByStatus[status] || 'history.unknown');
    }

    function escapeHtml(value) {
        return window.YDLNAS_MEDIA_UI.escapeHtml(value);
    }

    function escapeAttr(value) {
        return escapeHtml(value);
    }

    function setActivityStatus(label) {
        // Announce phase changes once, not every transfer tick or status poll.
        const badge = $('#activity-status');
        if (badge.text() !== label) badge.text(label);
        return badge;
    }

    function renderDelivery(data) {
        const info = window.YDLNAS_MEDIA_UI.deliveryReadout(data, appLocale());
        const job = info && (data.job_id || data.uuid) + ':' + (data.playlist_index || '');
        $('#progress-container, #delivery-motion').prop('hidden', !info);
        $('#progress-container').toggleClass('is-indeterminate', !!info?.indeterminate);
        moveCourier(job, info?.percent ?? null, document.body.classList.contains('delivery-paused'), info?.indeterminate);
        if (info?.percent == null) $('#progress-bar').removeAttr('aria-valuenow');
        else $('#progress-bar').attr('aria-valuenow', info.percent);
        $('#activity-transfer').prop('hidden', !info || !(info.amount || info.bytes || info.speed || info.eta));
        if (!info) {
            $('#activity-transfer > span').prop('hidden', true).text('');
            return;
        }
        $('#progress-text').prop('hidden', !info.amount).text(info.amount ? info.amount + '%' : '');
        $('#activity-bytes').prop('hidden', !info.bytes).text(info.bytes);
        $('#activity-speed').prop('hidden', !info.speed).text(info.speed);
        $('#activity-eta').prop('hidden', !info.eta).text(info.eta ? translate('activity.eta', { value: info.eta }) : '');

        setActivityStatus(translate(info.statusKey));
        const summary = [];
        if (data.playlist_index) {
            const position = data.playlist_index + (data.playlist_count ? ' / ' + data.playlist_count : '');
            summary.push(translate('activity.playlist_item', { position }));
        }
        if (info.sizeHint) summary.push(translate(info.sizeHint));
        const finishing = ['merging', 'saving'].includes(data.phase);
        $('#activity-summary').text(summary.join(' · ') || translate(finishing ? 'activity.processing' : 'activity.in_progress'));
        return info;
    }

    $('#delivery-motion').on('click', function() {
        const paused = document.body.classList.toggle('delivery-paused');
        renderDelivery(activeDownload);
        const label = translate(paused ? 'activity.play_motion' : 'activity.pause_motion');
        $(this).attr({title: label, 'aria-label': label});
    });

    // A successful save, not a progress estimate, is the end of a delivery.
    function showDelivery(item) {
        if (item.file_exists === false) {
            addMessage(translate('detail.no_file'), 'warning');
            return;
        }
        const count = countDelivery(item);
        if (!count) return;
        if (count > 1) {
            $(`#${deliveryMessageId} .delivery-caption`).text(translate('message.files_completed', { count }));
            return;
        }
        const title = item.title || translate('common.untitled');
        const displayTitle = title.length > 50 ? title.substring(0, 50) + '…' : title;
        const caption = translate('message.download_completed', { title: displayTitle });
        deliveryMessageId = addMessage('', 'success');
        const panda = $('.delivery-position .delivery-panda').clone().attr('data-state', 'delivered');
        $(`#${deliveryMessageId}`).addClass('delivery-receipt').attr('role', 'status')
            .append(panda, $('<span class="delivery-caption">').text(caption));
    }

    function applyCurrentDownload(downloadData) {
        activityRevision++;
        activeDownload = downloadData;
        syncPreflightCountdown();
        updateActivityPanel(activeDownload);
    }

    function applyStatusResponse(response, revision) {
        if (!response || !response.success) {
            return;
        }

        updateStorageStatus(response.storage || null);
        updateQueueCount(Number(response.queue_count || 0), response.queue || []);
        updatePreflightReceipt(response.preflight_receipt || null);
        // A live update can overtake an in-flight status request on a slow NAS.
        if (revision === activityRevision && (response.current_download || !response.is_downloading)) {
            applyCurrentDownload(response.current_download || null);
        }
    }

    function isPreflightStatus(status) {
        return status === 'checking' || status === 'ready';
    }

    function getPreflightRemainingSeconds(data) {
        const readyAt = Number((data || {}).preflight_ready_at || 0);
        if (!readyAt) {
            return 0;
        }
        return Math.max(0, Math.ceil(readyAt - (Date.now() / 1000)));
    }

    function syncPreflightCountdown() {
        if (activeDownload && isPreflightStatus(activeDownload.status)) {
            if (!preflightCountdownTimer) {
                preflightCountdownTimer = window.setInterval(function() {
                    if (!activeDownload || !isPreflightStatus(activeDownload.status)) {
                        syncPreflightCountdown();
                        return;
                    }
                    updateActivityPanel(activeDownload);
                }, 250);
            }
            return;
        }
        if (preflightCountdownTimer) {
            window.clearInterval(preflightCountdownTimer);
            preflightCountdownTimer = null;
        }
    }

    function fetchStatus() {
        const request = ++statusRequest;
        const revision = activityRevision;
        $.ajax({
            method: "GET",
            url: "/youtube-dl/status",
            dataType: "json",
            success: function(response) {
                if (request === statusRequest) applyStatusResponse(response, revision);
            },
            error: function() {
                if (request === statusRequest) updateConnectionStatus(translate('connection.unavailable'), 'failed');
            }
        });
    }

    function startStatusPolling() {
        if (statusPollTimer) {
            clearInterval(statusPollTimer);
        }
        fetchStatus();
        statusPollTimer = setInterval(fetchStatus, 5000);
    }

    function updateStorageStatus(storage) {
        const chip = $('#storage-status');
        chip.removeClass('storage-ok storage-warning storage-critical storage-unavailable');
        if (!storage || !storage.available || storage.free_bytes === null || storage.free_bytes === undefined) {
            chip.text(translate('activity.storage_unavailable'))
                .addClass('storage-unavailable')
                .attr('title', translate('activity.storage_unavailable_title'))
                .prop('hidden', false);
            return;
        }

        const state = ['warning', 'critical'].indexOf(storage.state) >= 0 ? storage.state : 'ok';
        const free = formatFileSize({ file_exists: true, file_size_bytes: storage.free_bytes });
        chip.text(translate('activity.storage_free', { free: free }))
            .addClass(`storage-${state}`)
            .attr('title', translate(`activity.storage_${state}_title`))
            .prop('hidden', false);
    }

    function updateQueueCount(count, items) {
        const nextQueueCount = Math.max(0, count || 0);
        const nextQueueItems = Array.isArray(items) ? items : [];
        const currentSignature = JSON.stringify(queueItems.map(queueItemSignature));
        const nextSignature = JSON.stringify(nextQueueItems.map(queueItemSignature));
        queueCount = nextQueueCount;
        queueItems = nextQueueItems;
        $('#queue-count').text(translate('activity.queue_count', { count: queueCount }));
        if (currentSignature !== nextSignature) {
            renderQueueItems();
        }
    }

    function queueItemSignature(item) {
        return [
            item.id,
            item.position,
            item.url,
            item.resolution,
            item.source,
            Boolean(item.restored),
            item.playlist_mode,
            Boolean(item.write_thumbnail),
            item.state,
            item.title,
            item.channel,
            item.thumbnail,
            item.preflight_warning
        ];
    }

    function updatePreflightReceipt(receipt) {
        if (!receipt || !receipt.id || receipt.id === dismissedPreflightReceiptId) {
            preflightReceipt = null;
        } else {
            preflightReceipt = receipt;
        }
        renderPreflightReceipt();
    }

    function getPreflightReceiptItem() {
        if (!preflightReceipt || !preflightReceipt.existing) {
            return null;
        }
        const existing = preflightReceipt.existing;
        return historyItems.find((item) => item.uuid === existing.uuid) || normalizeHistoryItem(existing);
    }

    function renderPreflightReceipt() {
        const container = $('#preflight-receipt');
        const item = getPreflightReceiptItem();
        if (!preflightReceipt || !item) {
            container.prop('hidden', true).empty();
            return;
        }

        const thumbnail = getSafeThumbnailUrl(item.thumbnail_local_url || item.thumbnail);
        const canPreview = item.file_exists && (item.download_type === 'video' || item.download_type === 'audio');
        const thumbnailHtml = thumbnail ?
            `<img src="${escapeAttr(thumbnail)}" alt="" loading="lazy" referrerpolicy="no-referrer">` :
            `<span class="glyphicon ${getMediaPlaceholderIcon(item.download_type)}" aria-hidden="true"></span>`;
        const previewButton = canPreview ? `
            <button type="button" class="preflight-receipt-action preflight-receipt-preview"
                    title="${escapeAttr(translate('action.preview_title'))}" aria-label="${escapeAttr(translate('action.preview_title'))}">
                <span class="glyphicon glyphicon-play" aria-hidden="true"></span>
            </button>` : '';
        const downloadLink = item.file_exists ? `
            <a class="preflight-receipt-action" href="${getDownloadHref(item)}" download
               title="${escapeAttr(translate('action.download_title'))}" aria-label="${escapeAttr(translate('action.download_title'))}">
                <span class="glyphicon glyphicon-download-alt" aria-hidden="true"></span>
            </a>` : '';

        container.html(`
            <div class="preflight-receipt-media">${thumbnailHtml}</div>
            <div class="preflight-receipt-copy">
                <span>${escapeHtml(translate('queue.receipt_label'))}</span>
                <strong title="${escapeAttr(item.title || item.filename || translate('common.untitled'))}">${escapeHtml(item.title || item.filename || translate('common.untitled'))}</strong>
                <p>${escapeHtml(translate('queue.receipt_description'))}</p>
            </div>
            <div class="preflight-receipt-actions">
                ${previewButton}
                ${downloadLink}
                <button type="button" class="preflight-receipt-action preflight-receipt-details"
                        title="${escapeAttr(translate('queue.open_details_title'))}" aria-label="${escapeAttr(translate('queue.open_details_title'))}">
                    <span class="glyphicon glyphicon-info-sign" aria-hidden="true"></span>
                </button>
                <button type="button" class="preflight-receipt-action preflight-receipt-dismiss"
                        title="${escapeAttr(translate('queue.receipt_dismiss_title'))}" aria-label="${escapeAttr(translate('queue.receipt_dismiss_title'))}">
                    <span class="glyphicon glyphicon-remove" aria-hidden="true"></span>
                </button>
            </div>
        `).prop('hidden', false);
    }

    function renderQueueItems() {
        const container = $('#queue-items');
        const summary = $('#queue-summary');
        if (queueItems.length === 0) {
            summary.text(translate('activity.queue_empty'));
            container.html(`<div class="queue-empty">${escapeHtml(translate('activity.queue_hint'))}</div>`);
            return;
        }

        summary.text(translate('queue.waiting', { count: queueItems.length }));
        container.html(queueItems.map(function(item, index) {
            const position = Number(item.position || index + 1);
            const url = String(item.url || translate('queue.request'));
            const resolution = String(item.resolution || 'best');
            const source = String(item.source || 'web');
            const jobId = String(item.id || '');
            let sourceLabel = item.restored ?
                translate('queue.restored') :
                (source === 'api' ? translate('queue.api_request') : translate('queue.dashboard_request'));
            if (item.playlist_mode === 'first10') {
                sourceLabel += ` · ${translate('queue.first10')}`;
            } else if (item.playlist_mode === 'all') {
                sourceLabel += ` · ${translate('queue.all_items')}`;
            }
            return `
                <div class="queue-item">
                    <span class="queue-position">${position}</span>
                    <div class="queue-item-copy">
                        <strong title="${escapeAttr(url)}">${escapeHtml(formatQueueUrl(url))}</strong>
                        <span>${escapeHtml(sourceLabel)}</span>
                    </div>
                    <span class="resolution-tag ${getResolutionClass(resolution)}">${escapeHtml(getResolutionText(resolution))}</span>
                    <button type="button" class="queue-remove" data-job-id="${escapeAttr(jobId)}"
                            title="${escapeAttr(translate('queue.remove_title'))}" aria-label="${escapeAttr(translate('queue.remove_label'))}">
                        <span class="glyphicon glyphicon-remove" aria-hidden="true"></span>
                    </button>
                </div>
            `;
        }).join(''));
        container.find('.queue-remove').on('click', function() {
            removeQueuedJob(String($(this).attr('data-job-id') || ''));
        });
    }

    function formatQueueUrl(value) {
        try {
            const parsed = new URL(value);
            const compactPath = `${parsed.hostname}${parsed.pathname}`;
            return compactPath.length > 54 ? compactPath.substring(0, 51) + '...' : compactPath;
        } catch (error) {
            return value.length > 54 ? value.substring(0, 51) + '...' : value;
        }
    }

    function removeQueuedJob(jobId) {
        if (!jobId) {
            return;
        }
        $.ajax({
            method: 'POST',
            url: `/youtube-dl/q/${encodeURIComponent(jobId)}/remove`,
            dataType: 'json',
            success: function(response) {
                if (response.success) {
                    fetchStatus();
                    addMessage(translate('queue.removed'), 'info');
                } else {
                    addMessage(getResponseMessage(response, translate('queue.remove_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('queue.remove_failed')), 'error');
                fetchStatus();
            }
        });
    }

    function requestActiveCancellation() {
        const button = $('#cancel-active');
        button.prop('disabled', true);
        $.ajax({
            method: 'POST',
            url: '/youtube-dl/q/active/cancel',
            dataType: 'json',
            success: function(response) {
                if (response.success) {
                    addMessage(
                        translate(response.phase === 'preflight' ? 'message.preflight_canceled' : 'message.cancel_requested'),
                        'info'
                    );
                    fetchStatus();
                } else {
                    button.prop('disabled', false);
                    addMessage(getResponseMessage(response, translate('message.cancel_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                button.prop('disabled', false);
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.cancel_failed')), 'error');
                fetchStatus();
            }
        });
    }

    function updateActivityPanel(downloadData) {
        const data = downloadData || null;
        const delivery = renderDelivery(data);
        $('.activity-panel').toggleClass('is-idle', !data && queueCount === 0);
        if (!data) {
            $('#activity-title').text(queueCount > 0 ? translate('activity.waiting_queue') : translate('activity.idle'));
            $('#activity-summary').text(queueCount > 0 ? translate('activity.requests_queued') : translate('activity.no_active'));
            $('#activity-channel').text(queueCount > 0 ? translate('activity.worker_hint') : translate('activity.waiting_next'));
            setActivityStatus(queueCount > 0 ? translate('activity.queued') : translate('activity.idle'))
                .removeClass('status-completed status-failed status-pending status-canceled')
                .addClass('status-pending');
            $('#cancel-active').prop('hidden', true).prop('disabled', false);
            $('#activity-thumbnail-image').hide().attr('src', '');
            $('#activity-thumbnail-placeholder').show();
            return;
        }

        const status = data.status || 'working';
        const preflight = isPreflightStatus(status);
        const remaining = getPreflightRemainingSeconds(data);
        const title = data.title || translate('activity.preparing');
        const channel = data.channel || (preflight ? translate('activity.resolving') : '');
        $('#activity-title').text(title);
        $('#activity-thumbnail-placeholder').attr('class', 'media-tile icon-' + mediaKind(data));
        let activitySummary = translate('activity.in_progress');
        if (preflight && data.preflight_warning === 'metadata_unavailable') {
            activitySummary = translate('activity.metadata_unavailable');
        } else if (status === 'checking') {
            activitySummary = remaining > 0 ?
                translate('activity.checking_countdown', { count: remaining }) :
                translate('activity.checking_source');
        } else if (status === 'ready') {
            activitySummary = remaining > 0 ?
                translate('activity.ready_countdown', { count: remaining }) :
                translate('activity.starting');
        } else if (status === 'extracting_info') {
            activitySummary = translate('activity.getting_info');
        }
        if (!delivery) {
            $('#activity-summary').text(activitySummary);
            setActivityStatus(getStatusText(status));
        }
        $('#activity-channel').text(channel);
        $('#activity-status')
            .removeClass('status-completed status-failed status-pending status-canceled')
            .addClass(getStatusClass(status));
        $('#cancel-active')
            .prop('hidden', false)
            .prop('disabled', status === 'canceling')
            .attr('title', translate(preflight ? 'activity.undo_title' : 'activity.cancel_title'))
            .attr('aria-label', translate(preflight ? 'activity.undo_title' : 'activity.cancel_title'));
        $('#cancel-active .glyphicon')
            .toggleClass('glyphicon-stop', !preflight)
            .toggleClass('glyphicon-remove', preflight);

        if (data.thumbnail) {
            $('#activity-thumbnail-image').attr('src', data.thumbnail).show();
            $('#activity-thumbnail-placeholder').hide();
        } else {
            $('#activity-thumbnail-image').hide().attr('src', '');
            $('#activity-thumbnail-placeholder').show();
        }
    }

    function addMessage(message, type = 'info', autoHide = true) {
        if ($("#messages").length === 0) {
            $("body").prepend('<div id="messages" style="position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 400px;"></div>');
        }

        const messageId = 'msg-' + (++messageSequence);
        const alertClass = type === 'error' ? 'alert-danger' :
                          type === 'warning' ? 'alert-warning' :
                          type === 'success' ? 'alert-success' : 'alert-info';

        const messageHtml = `
            <div id="${messageId}" class="alert ${alertClass} alert-dismissible" style="margin-bottom: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <button type="button" class="close" data-dismiss="alert" aria-label="${escapeAttr(translate('common.close'))}">
                    <span aria-hidden="true">&times;</span>
                </button>
                ${escapeHtml(message)}
            </div>
        `;

        $("#messages").prepend(messageHtml);

        const messages = $("#messages .alert");
        if (messages.length > maxMessages) {
            messages.slice(maxMessages).fadeOut(300, function() {
                $(this).remove();
            });
        }

        if (autoHide) {
            setTimeout(() => {
                $(`#${messageId}`).fadeOut(300, function() {
                    $(this).remove();
                });
            }, 5000);
        }

        return messageId;
    }

    function clearMessages() {
        $("#messages .alert").fadeOut(300, function() {
            $(this).remove();
        });
    }

    function getResponseMessage(payload, fallback) {
        if (payload && payload.code) {
            const key = `server.${payload.code}`;
            const localized = translate(key, payload.params || {});
            if (localized !== key) {
                return localized;
            }
        }
        return (payload && payload.msg) || fallback;
    }

    function getAjaxErrorMessage(jqXHR, fallback) {
        if (jqXHR.responseJSON) {
            return getResponseMessage(jqXHR.responseJSON, fallback);
        }
        try {
            const response = JSON.parse(jqXHR.responseText);
            return getResponseMessage(response, fallback);
        } catch (e) {
            return fallback;
        }
    }

    function messagesTxt(msg) {
        const firstCommaIndex = msg.indexOf(',');
        if (firstCommaIndex === -1) {
            console.log("Invalid message format:", msg);
            return;
        }

        const messageType = msg.substring(0, firstCommaIndex);
        const messageContent = msg.substring(firstCommaIndex + 1).trim();

        if (messageType === "[RESTORE_HISTORY]") {
            try {
                if (!isHistoryRestoring) {
                    isHistoryRestoring = true;
                    historyRestoreCount = 0;
                    historyItems = [];
                    renderHistory();
                    console.log("Starting history restoration...");
                }

                const historyData = JSON.parse(messageContent);
                upsertHistoryItem(historyData, true);
                historyRestoreCount++;
            } catch (e) {
                console.error("Error parsing history data:", e, "Raw content:", messageContent);
            }

        } else if (messageType === "[HISTORY_RESTORE_COMPLETE]") {
            console.log(`History restoration completed. Restored ${historyRestoreCount} items.`);
            isHistoryRestoring = false;
            renderHistory();
            thdYn = historyItems.length > 0;
            saveLocalState();

        } else if (messageType === "[HISTORY_CLEARED]") {
            const hadHistory = historyItems.length > 0;
            historyItems = [];
            selectedHistoryUuid = null;
            renderHistory();
            saveLocalState();
            fetchHistory({ quiet: true });
            if (hadHistory) {
                addMessage(translate('message.history_reloaded'), 'warning');
            }

        } else if (messageType === "[HISTORY_DELETED]") {
            const hadItem = historyItems.some((item) => item.uuid === messageContent);
            removeHistoryItem(messageContent);
            if (selectedHistoryUuid === messageContent) {
                selectedHistoryUuid = null;
            }
            renderHistory();
            saveLocalState();
            if (hadItem) {
                addMessage(translate('message.history_deleted'), 'info');
            }

        } else if (messageType === "[COMPLETE]") {
            console.log("Complete message received");
            try {
                const completeData = JSON.parse(messageContent);
                upsertHistoryItem(completeData, false);
                renderHistory();
                thdYn = true;
                saveLocalState();
                const job = completeData.job_id || completeData.uuid;
                if (activeDownload && job === (activeDownload.job_id || activeDownload.uuid)) {
                    applyCurrentDownload(null);
                }
                fetchStatus();
                showDelivery(completeData);
            } catch (e) {
                console.error("Error parsing complete message:", e, "Raw content:", messageContent);
                addMessage(translate('message.completion_error'), 'error');
            }
        } else if (messageType === "[HISTORY_UPDATED]") {
            try {
                const historyData = JSON.parse(messageContent);
                upsertHistoryItem(historyData, false);
                renderHistory();
                saveLocalState();
                applyCurrentDownload(null);
                fetchStatus();
                if (historyData.status === 'canceled') {
                    addMessage(translate('message.download_canceled'), 'info');
                } else {
                    addMessage(translate('message.download_error'), 'error');
                }
            } catch (error) {
                console.error("Error parsing history update:", error);
                fetchHistory({ quiet: true });
            }
        } else if (messageType === "[RESTORE_ACTIVE]") {
            try {
                const activeData = JSON.parse(messageContent);
                console.log("Restoring active download:", activeData);
                applyCurrentDownload(activeData);

                const info = window.YDLNAS_MEDIA_UI.deliveryReadout(activeData, appLocale());
                if (info?.percent > 0 && activeData.progress < 100) {
                    const displayTitle = activeData.title && activeData.title.length > 30 ?
                                       activeData.title.substring(0, 30) + '...' : activeData.title;
                    addMessage(translate('message.resuming', { title: displayTitle, progress: info.amount }), 'info');
                }
            } catch (e) {
                console.error("Error parsing active download data:", e);
            }

        } else if (messageType === "[ACTIVE_UPDATED]") {
            try {
                applyCurrentDownload(JSON.parse(messageContent));
            } catch (error) {
                console.error('Error parsing active download update:', error);
                fetchStatus();
            }

        } else if (messageType === "[QUEUE_UPDATED]") {
            fetchStatus();

        } else if (messageType === "[DUPLICATE]") {
            try {
                const duplicateData = JSON.parse(messageContent);
                const existing = duplicateData.existing || {};
                const title = existing.title || existing.filename || translate('common.untitled');
                updatePreflightReceipt(duplicateData);
                addMessage(translate('message.already_on_nas', { title: title }), 'warning');
                applyCurrentDownload(null);
                fetchStatus();
                fetchHistory({ quiet: true });
            } catch (error) {
                console.error('Error parsing duplicate download data:', error);
                fetchStatus();
            }

        } else if (messageType === "[PREFLIGHT_CANCELED]") {
            applyCurrentDownload(null);
            addMessage(translate('message.preflight_canceled'), 'info');
            fetchStatus();

        } else if (messageType === "[PROGRESS]") {
            // Older servers send the percentage separately. A structured
            // transfer must update the phase, amount and percentage together.
            if (activeDownload && activeDownload.progress_indeterminate === undefined) {
                activityRevision++;
                activeDownload.progress = parseFloat(messageContent);
                renderDelivery(activeDownload);
            }

        } else if (messageType === "[TRANSFER]") {
            try {
                const next = window.YDLNAS_MEDIA_UI.mergeTransfer(activeDownload, JSON.parse(messageContent));
                if (!next) return;
                if (next.status !== activeDownload.status) {
                    applyCurrentDownload(next);
                } else {
                    activityRevision++;
                    activeDownload = next;
                    renderDelivery(next);
                }
            } catch (error) {
                console.error('Error parsing transfer statistics:', error);
            }

        } else if (messageType === "[MSG]") {
            const localizedMessages = {
                "Shared URL received. Added to the NAS queue.": translate('message.shared_queued'),
                "Download error occurred": translate('message.download_error')
            };
            const message = localizedMessages[messageContent] || messageContent;

            const skipMessages = [
                "WebSocket connection opened.",
                "Connection lost. Reconnecting...",
                "We received your download. Please wait."
            ];

            const downloadPatterns = [
                /^\[Started\] downloading/,
                /^\[Finished\] downloading/,
                /Merging files/,
                /Downloading\.\.\./,
                /Getting video information/
            ];

            if (!skipMessages.includes(message.trim()) &&
                !downloadPatterns.some(pattern => pattern.test(message))) {

                let messageType = 'info';
                if (message.includes('error') || message.includes('failed')) {
                    messageType = 'error';
                } else if (message.includes('warning')) {
                    messageType = 'warning';
                } else if (message.includes('completed') || message.includes('finished')) {
                    messageType = 'success';
                }

                addMessage(message, messageType);
            }

            console.log("Message:", message);

        } else if (["[TITLE]", "[CHANNEL]", "[THUMBNAIL]"].includes(messageType)) {
            if (activeDownload) {
                activityRevision++;
                activeDownload[messageType.slice(1, -1).toLowerCase()] = messageContent;
                updateActivityPanel(activeDownload);
            }
        }
    }

    function showConfirmModal(title, message, onConfirm, confirmText) {
        $('.confirm-modal').remove();
        $(document).off('keydown.confirmModal');
        const returnFocus = document.activeElement;

        const modal = $(`
            <div class="confirm-modal" role="dialog" aria-modal="true"
                 aria-labelledby="confirm-modal-title" aria-describedby="confirm-modal-message">
                <div class="confirm-content">
                    <h4 id="confirm-modal-title">${escapeHtml(title)}</h4>
                    <p id="confirm-modal-message">${escapeHtml(message)}</p>
                    <div class="confirm-buttons">
                        <button type="button" class="btn btn-default confirm-cancel">${escapeHtml(translate('common.cancel'))}</button>
                        <button type="button" class="btn btn-danger confirm-ok">${escapeHtml(confirmText || translate('common.delete'))}</button>
                    </div>
                </div>
            </div>
        `);

        $('body').append(modal);

        function closeConfirmModal(restoreFocus) {
            $(document).off('keydown.confirmModal');
            modal.remove();
            if (restoreFocus && returnFocus && document.contains(returnFocus)) {
                returnFocus.focus();
            }
        }

        modal.find('.confirm-ok').on('click', function() {
            closeConfirmModal(false);
            if (typeof onConfirm === 'function') {
                onConfirm();
            }
        });

        modal.find('.confirm-cancel').on('click', function() {
            closeConfirmModal(true);
        });

        modal.on('click', function(e) {
            if (e.target === modal[0]) {
                closeConfirmModal(true);
            }
        });

        $(document).on('keydown.confirmModal', function(event) {
            if (event.key === 'Escape') {
                closeConfirmModal(true);
            }
        });
        modal.find('.confirm-cancel').focus();
    }

    function closeMediaPreview() {
        window.YDLNAS_MEDIA_UI.closePreview();
    }

    function showMediaPreview(item, startSeconds) {
        if (!window.YDLNAS_MEDIA_UI.openPreview(item, translate, startSeconds)) {
            addMessage(translate('preview.unavailable'), 'warning');
        }
    }

    function closeSubtitleQa() {
        $('.subtitle-qa-modal').remove();
    }

    function formatQaPercent(value) {
        const percentage = Number(value) * 100;
        return Number.isFinite(percentage) ? `${percentage.toFixed(1)}%` : '--';
    }

    function showSubtitleQa(item) {
        if (!item || !item.file_exists || item.download_type !== 'subtitle') {
            addMessage(translate('qa.unavailable'), 'warning');
            return;
        }

        closeSubtitleQa();
        const title = item.title || item.filename || translate('action.subtitle_qa');
        const modal = $(`
            <div class="subtitle-qa-modal" role="dialog" aria-modal="true" aria-labelledby="subtitle-qa-title">
                <div class="subtitle-qa-content">
                    <header class="subtitle-qa-header">
                        <div>
                            <span>${escapeHtml(translate('action.subtitle_qa'))}</span>
                            <h2 id="subtitle-qa-title">${escapeHtml(title)}</h2>
                            <p>${escapeHtml(item.filename || translate('qa.subtitle_file'))}</p>
                        </div>
                        <button type="button" class="subtitle-qa-close" title="${escapeAttr(translate('qa.close'))}" aria-label="${escapeAttr(translate('qa.close'))}">
                            <span class="glyphicon glyphicon-remove" aria-hidden="true"></span>
                        </button>
                    </header>
                    <form class="subtitle-qa-form">
                        <label class="subtitle-qa-field">
                            <span>${escapeHtml(translate('qa.reference'))}</span>
                            <textarea class="form-control" name="reference" rows="8" maxlength="100000" required placeholder="${escapeAttr(translate('qa.reference_placeholder'))}"></textarea>
                        </label>
                        <label class="subtitle-qa-field">
                            <span>${escapeHtml(translate('qa.keywords'))} <small>${escapeHtml(translate('qa.keywords_hint'))}</small></span>
                            <input class="form-control" name="keywords" type="text" placeholder="${escapeAttr(translate('qa.keywords_placeholder'))}">
                        </label>
                        <div class="subtitle-qa-error" role="alert" hidden></div>
                        <div class="subtitle-qa-actions">
                            <button type="button" class="btn btn-default subtitle-qa-cancel">${escapeHtml(translate('common.cancel'))}</button>
                            <button type="submit" class="btn btn-primary subtitle-qa-submit">
                                <span class="glyphicon glyphicon-stats" aria-hidden="true"></span>
                                ${escapeHtml(translate('qa.analyze'))}
                            </button>
                        </div>
                    </form>
                    <section class="subtitle-qa-results" aria-live="polite" hidden></section>
                </div>
            </div>
        `);

        $('body').append(modal);
        modal.find('textarea[name="reference"]').focus();
        modal.find('.subtitle-qa-form').on('submit', function(event) {
            event.preventDefault();
            analyzeSubtitle(item, modal);
        });
    }

    function analyzeSubtitle(item, modal) {
        const form = modal.find('.subtitle-qa-form');
        const submit = modal.find('.subtitle-qa-submit');
        const error = modal.find('.subtitle-qa-error');
        const reference = String(form.find('[name="reference"]').val() || '').trim();
        const keywords = String(form.find('[name="keywords"]').val() || '').trim();

        if (!reference) {
            error.text(translate('qa.reference_required')).prop('hidden', false);
            form.find('[name="reference"]').focus();
            return;
        }

        error.prop('hidden', true).empty();
        submit.prop('disabled', true).html(`<span class="glyphicon glyphicon-refresh qa-spin" aria-hidden="true"></span> ${escapeHtml(translate('qa.analyzing'))}`);
        $.ajax({
            method: 'POST',
            url: `/youtube-dl/subtitle-qa/${encodeURIComponent(item.uuid)}`,
            data: JSON.stringify({ reference: reference, keywords: keywords }),
            contentType: 'application/json',
            dataType: 'json',
            success: function(response) {
                if (!response.success) {
                    error.text(getResponseMessage(response, translate('qa.failed'))).prop('hidden', false);
                    return;
                }
                renderSubtitleQaResults(modal, response);
            },
            error: function(jqXHR) {
                error.text(getAjaxErrorMessage(jqXHR, translate('qa.failed'))).prop('hidden', false);
            },
            complete: function() {
                submit.prop('disabled', false).html(`<span class="glyphicon glyphicon-stats" aria-hidden="true"></span> ${escapeHtml(translate('qa.analyze'))}`);
            }
        });
    }

    function renderSubtitleQaResults(modal, response) {
        const result = response.result || {};
        const cer = result.cer || {};
        const wer = result.wer || {};
        const crr = result.crr || {};
        const keywords = Array.isArray(result.keywords) ? result.keywords : [];
        const keywordRows = keywords.length ? keywords.map(function(keyword) {
            const rate = keyword.preservation_rate === null ? translate('qa.not_in_reference') : formatQaPercent(keyword.preservation_rate);
            return `
                <tr>
                    <td>${escapeHtml(keyword.keyword)}</td>
                    <td>${Number(keyword.reference_count || 0)}</td>
                    <td>${Number(keyword.subtitle_count || 0)}</td>
                    <td>${rate}</td>
                </tr>
            `;
        }).join('') : '';
        const keywordSection = keywordRows ? `
            <div class="subtitle-qa-keywords">
                <h3>${escapeHtml(translate('qa.keyword_preservation'))}</h3>
                <div class="subtitle-qa-table-wrap">
                    <table>
                        <thead><tr><th>${escapeHtml(translate('qa.keyword'))}</th><th>${escapeHtml(translate('qa.reference_short'))}</th><th>${escapeHtml(translate('qa.subtitle_short'))}</th><th>${escapeHtml(translate('qa.preserved'))}</th></tr></thead>
                        <tbody>${keywordRows}</tbody>
                    </table>
                </div>
            </div>
        ` : '';

        modal.find('.subtitle-qa-results').html(`
            <div class="subtitle-qa-result-heading">
                <div>
                    <span>${escapeHtml(translate('qa.analysis_complete'))}</span>
                    <h3>${escapeHtml((response.file && response.file.filename) || translate('qa.subtitle_file'))}</h3>
                </div>
                <span class="subtitle-qa-engine">nlptutti ${escapeHtml(result.nlptutti_version || '')}</span>
            </div>
            <div class="subtitle-qa-metrics">
                <div><span>${escapeHtml(translate('qa.character_accuracy'))}</span><strong>${formatQaPercent(crr.crr)}</strong><small>${escapeHtml(translate('qa.higher_better'))}</small></div>
                <div><span>${escapeHtml(translate('qa.character_error'))}</span><strong>${formatQaPercent(cer.cer)}</strong><small>${escapeHtml(translate('qa.lower_better'))}</small></div>
                <div><span>${escapeHtml(translate('qa.word_error'))}</span><strong>${formatQaPercent(wer.wer)}</strong><small>${escapeHtml(translate('qa.lower_better'))}</small></div>
            </div>
            <div class="subtitle-qa-breakdown">
                <div><span>${escapeHtml(translate('qa.characters'))}</span><strong>${Number(result.subtitle_characters || 0)}</strong><small>${escapeHtml(translate('qa.reference_count', { count: Number(result.reference_characters || 0) }))}</small></div>
                <div><span>${escapeHtml(translate('qa.words'))}</span><strong>${Number(result.subtitle_words || 0)}</strong><small>${escapeHtml(translate('qa.reference_count', { count: Number(result.reference_words || 0) }))}</small></div>
                <div><span>${escapeHtml(translate('qa.substitutions'))}</span><strong>${Number(cer.substitutions || 0)}</strong><small>${escapeHtml(translate('qa.character_level'))}</small></div>
                <div><span>${escapeHtml(translate('qa.deletions'))}</span><strong>${Number(cer.deletions || 0)}</strong><small>${escapeHtml(translate('qa.character_level'))}</small></div>
                <div><span>${escapeHtml(translate('qa.insertions'))}</span><strong>${Number(cer.insertions || 0)}</strong><small>${escapeHtml(translate('qa.character_level'))}</small></div>
            </div>
            ${keywordSection}
            <div class="subtitle-qa-result-actions">
                <button type="button" class="btn btn-default subtitle-qa-edit">${escapeHtml(translate('qa.edit_reference'))}</button>
                <button type="button" class="btn btn-primary subtitle-qa-done">${escapeHtml(translate('common.done'))}</button>
            </div>
        `).prop('hidden', false);
        modal.find('.subtitle-qa-form').prop('hidden', true);
        modal.find('.subtitle-qa-results').attr('tabindex', '-1').focus();
    }

    function fetchHistory(options) {
        const settings = Object.assign({ quiet: false }, options || {});
        if (historyFetchInFlight) {
            pendingHistoryRefresh = true;
            return;
        }
        historyFetchInFlight = true;
        $.ajax({
            method: "GET",
            url: "/youtube-dl/history",
            dataType: "json",
            success: function(response) {
                if (response.success) {
                    historyItems = (response.history || []).map(normalizeHistoryItem);
                    renderHistory();
                    saveLocalState();
                    if (!settings.quiet) {
                        addMessage(translate('message.file_list_refreshed'), 'success');
                    }
                } else {
                    addMessage(getResponseMessage(response, translate('message.refresh_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.refresh_failed')), 'error');
            },
            complete: function() {
                historyFetchInFlight = false;
                if (pendingHistoryRefresh) {
                    pendingHistoryRefresh = false;
                    scheduleDashboardRefresh(50);
                }
            }
        });
    }

    function scheduleDashboardRefresh(delay) {
        if (dashboardRefreshTimer) {
            clearTimeout(dashboardRefreshTimer);
        }
        dashboardRefreshTimer = setTimeout(function() {
            dashboardRefreshTimer = null;
            fetchStatus();
            fetchHistory({ quiet: true });
        }, typeof delay === 'number' ? delay : 150);
    }

    function clearAllHistory() {
        $.ajax({
            method: "POST",
            url: "/youtube-dl/history/clear",
            success: function(response) {
                if (response.success) {
                    const hadHistory = historyItems.length > 0;
                    historyItems = [];
                    selectedHistoryUuid = null;
                    renderHistory();
                    saveLocalState();
                    fetchHistory({ quiet: true });
                    if (hadHistory) {
                        addMessage(translate('message.history_cleared'), 'warning');
                    }
                } else {
                    addMessage(getResponseMessage(response, translate('message.clear_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.clear_error')), 'error');
            }
        });
    }

    function deleteHistoryItem(uuid) {
        $.ajax({
            method: "POST",
            url: `/youtube-dl/history/delete/${encodeURIComponent(uuid)}`,
            success: function(response) {
                if (response.success) {
                    const hadItem = historyItems.some((item) => item.uuid === uuid);
                    removeHistoryItem(uuid);
                    if (selectedHistoryUuid === uuid) {
                        selectedHistoryUuid = null;
                    }
                    renderHistory();
                    saveLocalState();
                    if (hadItem) {
                        addMessage(translate('message.history_item_deleted'), 'info');
                    }
                } else {
                    addMessage(getResponseMessage(response, translate('message.history_delete_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.history_delete_error')), 'error');
            }
        });
    }

    function deleteHistoryFile(uuid) {
        $.ajax({
            method: "POST",
            url: `/youtube-dl/history/delete-file/${encodeURIComponent(uuid)}`,
            success: function(response) {
                if (response.success) {
                    const deletedUuids = response.deleted_uuids || [uuid];
                    const deletedCount = deletedUuids.filter((deletedUuid) => historyItems.some((item) => item.uuid === deletedUuid)).length;
                    deletedUuids.forEach(removeHistoryItem);
                    if (deletedUuids.indexOf(selectedHistoryUuid) >= 0) {
                        selectedHistoryUuid = null;
                    }
                    renderHistory();
                    saveLocalState();
                    if (deletedCount > 0) {
                        addMessage(translate('message.file_deleted'), 'warning');
                    }
                } else {
                    addMessage(getResponseMessage(response, translate('message.file_delete_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.file_delete_error')), 'error');
            }
        });
    }

    function retryHistoryItem(uuid, resolution) {
        return $.ajax({
            method: "POST",
            url: `/youtube-dl/history/retry/${encodeURIComponent(uuid)}`,
            data: JSON.stringify(resolution ? { resolution: resolution } : {}),
            contentType: 'application/json',
            success: function(response) {
                if (response.success) {
                    fetchStatus();
                    addMessage(translate('message.retry_submitted'), 'success');
                } else {
                    addMessage(getResponseMessage(response, translate('message.retry_failed')), 'error');
                }
            },
            error: function(jqXHR) {
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.retry_error')), 'error');
            }
        });
    }

    function downloadProfileStorage() {
        try {
            return window.localStorage;
        } catch (error) {
            return null;
        }
    }

    function restoreDownloadProfile() {
        const helper = window.YDLNAS_DOWNLOAD_PROFILE;
        if (!helper || typeof helper.load !== 'function') {
            return;
        }
        const profile = helper.load(downloadProfileStorage());
        if (!profile) {
            return;
        }

        const resolutionOption = $('#selResolution option').filter(function() {
            return this.value === profile.resolution;
        });
        if (!resolutionOption.length) {
            return;
        }

        $('#selResolution').val(profile.resolution).trigger('change');
        if (profile.mode === 'subtitle' && profile.subtitleLanguage) {
            const languageOption = $('#selSubtitleLanguage option').filter(function() {
                return this.value === profile.subtitleLanguage;
            });
            if (languageOption.length) {
                $('#selSubtitleLanguage').val(profile.subtitleLanguage);
            }
        }
    }

    function saveDownloadProfile(resolution) {
        const helper = window.YDLNAS_DOWNLOAD_PROFILE;
        if (helper && typeof helper.save === 'function') {
            helper.save(downloadProfileStorage(), resolution);
        }
    }

    function syncModeFromResolution() {
        const selectedValue = $('#selResolution').val();
        let mode = 'video';
        if (selectedValue === 'audio-m4a' || selectedValue === 'audio-mp3' || selectedValue === 'audio-opus' || selectedValue === 'audio') {
            mode = 'audio';
        } else if (selectedValue === 'srt' || selectedValue === 'vtt') {
            mode = 'subtitle';
        }
        $('.mode-tab').removeClass('active').attr('aria-pressed', 'false');
        $(`.mode-tab[data-download-mode="${mode}"]`).addClass('active').attr('aria-pressed', 'true');
        $('#subtitleLanguageContainer').prop('hidden', mode !== 'subtitle');
        $('#write-thumbnail').prop('disabled', mode === 'subtitle');
    }

    function setDownloadMode(mode) {
        if (mode === 'audio') {
            $('#selResolution').val('audio-mp3');
        } else if (mode === 'subtitle') {
            $('#selResolution').val('vtt');
        } else if ($('#selResolution').val() === 'audio-m4a' || $('#selResolution').val() === 'audio-mp3' || $('#selResolution').val() === 'audio-opus' || $('#selResolution').val() === 'srt' || $('#selResolution').val() === 'vtt') {
            $('#selResolution').val('best');
        }

        $('#selResolution').trigger('change');
    }

    $(document).on("submit", "#form1", function(event){
        event.preventDefault();
        console.log("Download form submitted");

        clearMessages();

        var data = {};
        data.url = $("#url").val();

        let subtitleLan = '';
        if ($("#selResolution").val() == 'vtt' || $("#selResolution").val() == 'srt') {
            subtitleLan = $("#selSubtitleLanguage").val();
            data.resolution = `${$("#selResolution").val()}|${subtitleLan}`;
        } else {
            data.resolution = $("#selResolution").val();
        }
        const playlistKind = updatePlaylistGuard();
        data.playlist_mode = $('#playlist-mode').val() || 'single';
        data.write_thumbnail = $('#write-thumbnail').is(':checked') && !/^(srt|vtt)/.test(data.resolution);
        data.filename_style = $('#filename-style').val();
        data.filename_title = $('#filename-title').val().trim();
        console.log("Selected resolution:", data.resolution);

        if (!data.url) {
            addMessage(translate('message.enter_url'), 'warning');
            return false;
        }
        if (
            (playlistKind === 'playlist' || playlistKind === 'channel')
            && (!$('#playlist-mode').val() || $('#playlist-mode').val() === 'single')
        ) {
            addMessage(translate('message.playlist_scope_required'), 'warning');
            $('#playlist-mode').focus();
            return false;
        }

        $.ajax({
            method: "POST",
            url: "/youtube-dl/q",
            data: JSON.stringify(data),
            dataType: "json",
            contentType: "application/json",
            success: function(response, status) {
                console.log("AJAX success:", response);
                if ((response.queued || response.duplicate) && $('#url').val() === data.url) {
                    $('#url').val('');
                    updatePlaylistGuard();
                }
                if (response.duplicate) {
                    const duplicate = response.existing || response.job || {};
                    const label = duplicate.title || duplicate.filename || formatQueueUrl(data.url);
                    fetchStatus();
                    addMessage(translate('message.already_queued', { title: label }), 'warning');
                    return;
                }
                if (response.queued === true) {
                    saveDownloadProfile(data.resolution);
                    if ($('#filename-title').val().trim() === data.filename_title) { $('#filename-title').val(''); }
                }
                fetchStatus();
                addMessage(translate('message.request_submitted'), 'success');
            },
            error: function(jqXHR, textStatus, errorThrown) {
                console.log("AJAX error - textStatus:", textStatus);
                console.log("AJAX error - errorThrown:", errorThrown);
                addMessage(getAjaxErrorMessage(jqXHR, translate('message.request_failed', { status: textStatus })), 'error');
            }
        });

        return false;
    });

    $(document).on("click", "#history-search-button", function() {
        applyHistorySearch();
    });

    $(document).on('click', '#history-filters-toggle', function() {
        const expanded = $(this).attr('aria-expanded') !== 'true';
        $(this).attr('aria-expanded', String(expanded));
        $('#history-filter-panel').toggleClass('is-open', expanded);
    });

    function openActionDialog(title, content) {
        const returnFocus = document.activeElement;
        const dialog = $(`<dialog class="download-action-dialog" aria-labelledby="download-action-title">
            <div class="action-dialog-heading"><h3 id="download-action-title">${escapeHtml(title)}</h3>
                <button type="button" class="action-dialog-close btn btn-default" aria-label="${escapeAttr(translate('common.close'))}"><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></button></div>
            <div class="action-dialog-body">${content}</div></dialog>`);
        $('body').append(dialog);
        dialog.find('.action-dialog-close').on('click', function() { dialog[0].close(); });
        dialog.on('click', function(event) {
            if (event.target === dialog[0]) {
                const box = dialog[0].getBoundingClientRect();
                if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) { dialog[0].close(); }
            }
        });
        dialog.on('close', function() {
            dialog.remove();
            if (returnFocus && document.contains(returnFocus)) { returnFocus.focus(); }
        });
        dialog[0].showModal();
        return dialog;
    }

    $(document).on('click', '.action-more', function(event) {
        event.stopPropagation();
        const item = historyItems.find(function(row) { return row.uuid === $(event.currentTarget).data('uuid'); });
        if (!item) { return; }
        const dialog = openActionDialog(item.title || translate('common.untitled'), renderActionButtons(item, 'menu'));
        dialog.find('.action-btn').on('click', function() { dialog[0].close(); });
    });

    $(document).on('click', '.failure-cookies', function() {
        dismissHistoryDrawer(false);
        $('#download-options').prop('open', true);
        document.getElementById('cookies-management').scrollIntoView({ block: 'center' });
        $('#cookies-status').attr('tabindex', '-1').focus();
    });

    $(document).on('click', '.failure-profile', function() {
        const uuid = $(this).data('uuid');
        const item = historyItems.find(function(row) { return row.uuid === uuid; });
        if (!item) { return; }
        const profiles = item.download_type === 'audio' ? ['audio-m4a', 'audio-mp3', 'audio-opus'] :
            item.download_type === 'subtitle' ? ['srt|' + String(item.resolution).split('|')[1], 'vtt|' + String(item.resolution).split('|')[1]] :
                ['best', 'compatible-mp4', '1080p', '720p', '480p'];
        const options = profiles.map(function(profile) {
            const label = profile === 'best' ? translate('composer.share_best') : profile === 'compatible-mp4' ? translate('composer.compatible_mp4') : profile;
            return `<option value="${escapeAttr(profile)}"${profile === item.resolution ? ' selected' : ''}>${escapeHtml(label)}</option>`;
        }).join('');
        const dialog = openActionDialog(translate('failure.change_profile'), `
            <label for="retry-profile">${escapeHtml(translate('composer.quality'))}</label>
            <select id="retry-profile" class="form-control admin-control">${options}</select>
            <button type="button" class="btn btn-primary retry-profile-submit">${escapeHtml(translate('action.retry'))}</button>`);
        dialog.find('.retry-profile-submit').on('click', function() {
            const button = $(this).prop('disabled', true);
            retryHistoryItem(uuid, dialog.find('#retry-profile').val()).done(function(result) {
                if (result.success) { dialog[0].close(); }
            }).always(function() { button.prop('disabled', false); });
        });
        dialog.find('select').focus();
    });

    $(document).on('click', '.failure-diagnostics', function() {
        const button = $(this).prop('disabled', true);
        $.getJSON('/youtube-dl/history/diagnostics/' + encodeURIComponent(button.data('uuid'))).done(function(result) {
            const value = JSON.stringify(result.diagnostics, null, 2);
            const dialog = openActionDialog(translate('failure.copy_diagnostics'), `
                <p>${escapeHtml(translate('failure.diagnostics_privacy'))}</p>
                <textarea class="diagnostics-report form-control" readonly aria-label="${escapeAttr(translate('failure.copy_diagnostics'))}">${escapeHtml(value)}</textarea>
                <p class="diagnostics-result" role="status"></p>`);
            const report = dialog.find('textarea')[0];
            report.focus();
            report.select();
            function finishCopy(copied) {
                if (!copied) {
                    try { copied = document.execCommand('copy'); } catch (error) { /* Local HTTP may require manual copy. */ }
                }
                dialog.find('.diagnostics-result').text(translate(copied ? 'failure.diagnostics_copied' : 'failure.diagnostics_select'));
            }
            if (window.isSecureContext && navigator.clipboard) {
                navigator.clipboard.writeText(value).then(function() { finishCopy(true); }, function() { finishCopy(false); });
            } else { finishCopy(false); }
        }).fail(function(jqXHR) {
            addMessage(getAjaxErrorMessage(jqXHR, translate('failure.diagnostics_failed')), 'error');
        }).always(function() { button.prop('disabled', false); });
    });

    $(document).on("keydown", "#history-search", function(event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            applyHistorySearch();
        }
    });

    $(document).on("search", "#history-search", function() {
        applyHistorySearch();
    });

    $(document).on("change", "#history-sort, #history-status-filter", function() {
        historyPrefs.sort = $('#history-sort').val();
        historyPrefs.status = $('#history-status-filter').val();
        resetHistoryPaging();
        saveHistoryPrefs();
        renderHistory();
    });

    $(document).on("click", ".history-type-option", function() {
        historyPrefs.type = $(this).data('history-type') || 'all';
        resetHistoryPaging();
        applyHistoryPrefsToControls();
        saveHistoryPrefs();
        renderHistory();
    });

    $(document).on("click", ".history-view-btn", function() {
        historyPrefs.view = $(this).data('history-view') === 'grid' ? 'grid' : 'list';
        selectedHistoryUuid = null;
        applyHistoryPrefsToControls();
        saveHistoryPrefs();
        renderHistory();
    });

    $(document).on("click", "#history-insights-toggle", function() {
        selectedHistoryUuid = null;
        historyOverviewOpen = true;
        renderHistory();
        focusHistoryDrawerControl('#close-insights');
    });

    $(document).on("click", ".insights-filter", function() {
        applyInsightsFilter($(this).data('history-type'), $(this).data('history-status'));
    });

    $(document).on("click", "#reset-history-filters, .empty-reset", function() {
        const currentView = historyPrefs.view || 'list';
        historyPrefs = {
            sort: 'date-desc',
            status: 'all',
            type: 'all',
            search: '',
            view: currentView
        };
        applyHistoryPrefsToControls();
        resetHistoryPaging();
        saveHistoryPrefs();
        renderHistory();
    });

    $(document).on("click", ".history-page-btn, .history-page-nav", function() {
        if ($(this).prop('disabled')) {
            return;
        }

        currentHistoryPage = clampHistoryPage($(this).data('page'), getHistoryTotalPages(getFilteredHistoryItems().length));
        selectedHistoryUuid = null;
        renderHistory();
    });

    $(document).on("click", ".mode-tab", function() {
        setDownloadMode($(this).data('download-mode'));
    });

    $(document).on("click", "#cancel-active", function() {
        const preflight = activeDownload && isPreflightStatus(activeDownload.status);
        showConfirmModal(
            translate(preflight ? 'confirm.undo_download_heading' : 'confirm.cancel_download_heading'),
            translate(preflight ? 'confirm.undo_download_message' : 'confirm.cancel_download_message'),
            requestActiveCancellation,
            translate(preflight ? 'activity.undo' : 'activity.cancel')
        );
    });

    $(document).on("change", "#selResolution", function() {
        syncModeFromResolution();
    });

    $(document).on("input change", "#url", function() {
        updatePlaylistGuard();
    });

    $(document).on("change", "#share-default-profile", function() {
        saveShareProfile($(this).val());
    });

    $(document).on("click", "#bookmarklet-link", function(event) {
        // Clicking it here would only reopen this dashboard; it is meant to be dragged.
        event.preventDefault();
        addMessage(translate('message.bookmarklet_drag'), 'info');
    });

    $(document).on("change", "#cookies-file", function() {
        const file = this.files && this.files[0];
        this.value = '';
        uploadCookiesFile(file);
    });

    $(document).on("click", "#cookies-delete", function() {
        showConfirmModal(
            translate('confirm.cookies_remove_heading'),
            translate('confirm.cookies_remove_message'),
            deleteManagedCookies,
            translate('composer.cookies_remove')
        );
    });

    $(document).on("click keydown", ".history-row, .history-card, .history-grid-card", function(event) {
        if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') {
            return;
        }
        if ($(event.target).closest('.action-btn, a, button, select, input').length) {
            return;
        }
        event.preventDefault();
        selectHistoryItem($(this).data('uuid'));
    });

    $(document).on("click", "#close-detail", function() {
        dismissHistoryDrawer(true);
    });

    $(document).on("click", "#close-insights, #history-detail-backdrop", function() {
        dismissHistoryDrawer(true);
    });

    $(document).on("click", "#refresh-history", function() {
        fetchHistory();
        if (subtitleSearchUI.active()) subtitleSearchUI.search();
    });

    $(document).on("click", "#clear-history", function() {
        showConfirmModal(
            translate('confirm.clear_heading'),
            translate('confirm.clear_message'),
            clearAllHistory,
            translate('history.clear_rows')
        );
    });

    $(document).on("click", ".action-history-delete", function(event) {
        event.stopPropagation();
        const uuid = $(this).data('uuid');
        const item = historyItems.find((historyItem) => historyItem.uuid === uuid);
        const title = item ? item.title : translate('common.untitled');

        showConfirmModal(
            translate('confirm.delete_history_heading'),
            translate('confirm.delete_history_message', { title: title.substring(0, 50) }),
            function() {
                deleteHistoryItem(uuid);
            },
            translate('action.delete_history')
        );
    });

    $(document).on("click", ".action-file-delete", function(event) {
        event.stopPropagation();
        const uuid = $(this).data('uuid');
        const item = historyItems.find((historyItem) => historyItem.uuid === uuid);
        const title = item ? item.title : translate('history.file');
        const mountedFile = item && isMountedFile(item);
        const message = mountedFile ?
            translate('confirm.delete_mounted_message', { title: title.substring(0, 50) }) :
            translate('confirm.delete_file_message', { title: title.substring(0, 50) });

        showConfirmModal(
            translate('confirm.delete_file_heading'),
            message,
            function() {
                deleteHistoryFile(uuid);
            },
            translate('action.delete_file')
        );
    });

    $(document).on("click", ".action-retry", function(event) {
        event.stopPropagation();
        retryHistoryItem($(this).data('uuid'));
    });

    $(document).on("click", ".action-download", function(event) {
        event.stopPropagation();
    });

    $(document).on("click", ".action-preview", function(event) {
        event.stopPropagation();
        const uuid = $(this).data('uuid');
        showMediaPreview(historyItems.find((item) => item.uuid === uuid));
    });

    $(document).on("click", ".action-subtitle-qa", function(event) {
        event.stopPropagation();
        const uuid = $(this).data('uuid');
        showSubtitleQa(historyItems.find((item) => item.uuid === uuid));
    });

    $(document).on('click', '.preflight-receipt-preview', function() {
        showMediaPreview(getPreflightReceiptItem());
    });

    $(document).on('click', '.preflight-receipt-details', function() {
        const item = getPreflightReceiptItem();
        if (!item) {
            return;
        }
        selectedHistoryUuid = item.uuid;
        historyOverviewOpen = true;
        renderDetailDrawer(item);
        if (isCompactHistoryDrawer()) {
            focusHistoryDrawerControl('#close-detail');
        }
    });

    $(document).on('click', '.preflight-receipt-dismiss', function() {
        dismissedPreflightReceiptId = preflightReceipt ? preflightReceipt.id : '';
        preflightReceipt = null;
        renderPreflightReceipt();
    });

    $(document).on("click", ".media-preview-close", function() {
        closeMediaPreview();
    });

    $(document).on("click", ".media-preview-modal", function(event) {
        if (event.target === this) {
            closeMediaPreview();
        }
    });

    $(document).on("click", ".subtitle-qa-close, .subtitle-qa-cancel, .subtitle-qa-done", function() {
        closeSubtitleQa();
    });

    $(document).on("click", ".subtitle-qa-edit", function() {
        const modal = $(this).closest('.subtitle-qa-modal');
        modal.find('.subtitle-qa-results').prop('hidden', true).empty();
        modal.find('.subtitle-qa-form').prop('hidden', false);
        modal.find('textarea[name="reference"]').focus();
    });

    $(document).on("click", ".subtitle-qa-modal", function(event) {
        if (event.target === this) {
            closeSubtitleQa();
        }
    });

    $(document).on("keydown", function(event) {
        if (document.querySelector('dialog[open]')) {
            return;
        }
        if (event.key === 'Tab' && $('body').hasClass('history-drawer-open')) {
            trapHistoryDrawerFocus(event);
        } else if (event.key === 'Escape' && $('.media-preview-modal').length) {
            closeMediaPreview();
        } else if (event.key === 'Escape' && $('.subtitle-qa-modal').length) {
            closeSubtitleQa();
        } else if (event.key === 'Escape' && $('body').hasClass('history-drawer-open')) {
            dismissHistoryDrawer(true);
        }
    });

    let historyDrawerWasCompact = isCompactHistoryDrawer();
    window.addEventListener('resize', function() {
        const compact = isCompactHistoryDrawer();
        if (compact !== historyDrawerWasCompact) {
            historyDrawerWasCompact = compact;
            syncHistoryDrawerChrome(!!selectedHistoryUuid);
        }
    });

    document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible') {
            scheduleDashboardRefresh(100);
        }
    });

    window.addEventListener('pageshow', function() {
        scheduleDashboardRefresh(100);
    });

    const subtitleSearchUI = window.YDLNAS_LIBRARY_SEARCH.mount({
        translate: translate,
        preview: showMediaPreview,
        detail: selectHistoryItem,
        searchFiles: applyHistorySearch,
        closeDetail: function() { dismissHistoryDrawer(false); }
    });
    applyHistoryPrefsToControls();
    restoreDownloadProfile();
    syncModeFromResolution();
    updatePlaylistGuard();
    setupBookmarklet();
    loadPreferences();
    loadCookiesStatus();
    restoreLocalState();
    renderHistory();
    startStatusPolling();
    connectWebSocket();
});
