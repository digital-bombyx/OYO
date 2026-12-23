// ==UserScript==
// @name         Open YouTube Optimizer
// @namespace    https://greasyfork.org/users/1561081
// @version      3.2.0
// @description  Makes YouTube lighter and cleaner: codec, FPS and quality limits, hidden Shorts, ad blocks and clutter, autoplay control
// @description:ru Делает YouTube легче и чище: ограничение кодеков, FPS и качества, скрытие Shorts, рекламных блоков и лишнего, контроль автовоспроизведения
// @author       digital-bombyx (github.com/digital-bombyx), Diforz (github.com/Diforz)
// @homepageURL  https://github.com/digital-bombyx/OYO
// @supportURL   https://github.com/digital-bombyx/OYO/issues
// @updateURL    https://raw.githubusercontent.com/digital-bombyx/OYO/main/OYO.user.js
// @downloadURL  https://raw.githubusercontent.com/digital-bombyx/OYO/main/OYO.user.js
// @icon         https://raw.githubusercontent.com/digital-bombyx/OYO/main/imgs/OYO%20ICO.png
// @match        https://*.youtube.com/*
// @match        https://*.youtube-nocookie.com/*
// @exclude      https://studio.youtube.com/*
// @exclude      https://accounts.youtube.com/*
// @exclude      /^https?:\/\/\S+\.(txt|png|jpg|jpeg|gif|xml|svg|manifest|log|ini)[^\/]*$/
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        unsafeWindow
// @run-at       document-start
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    if (window.__ytOptimizerProInjected) return;
    window.__ytOptimizerProInjected = true;

    const VERSION = '3.2.0';

    // With GM_* grants `window` is the script manager's sandbox wrapper, so
    // anything that has to affect YouTube's own code goes through pageWindow.
    const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

    // Embedded players and the live chat are iframes: features work there,
    // but the settings button and menu command belong to the main page only.
    const IS_TOP_FRAME = window.top === window.self;

    // ============================================================================
    // CONFIGURATION
    // ============================================================================
    const QUALITY_ORDER = ['144p', '240p', '360p', '480p', '720p', '1080p', '1440p', '2160p', '4320p'];

    const DEFAULT_CONFIG = {
        // ⚡ Performance
        disableAnimations: false,
        blockNonH264: false,
        limitFps30: false,

        // 🎨 Appearance & Layout
        simplifyUI: false,
        disableBlurEffects: false,
        disableShadows: false,
        disableNotifications: false,

        // 🚫 Content Blocking
        removeAds: false,
        removeShorts: false,
        redirectShorts: false,
        removeComments: false,
        removeLiveChat: false,
        removePromo: false,

        // 🎬 Player
        disableAutoplay: false,
        pauseOnLoad: false,
        limitVideoQuality: false,
        maxQuality: '2160p',
        minQuality: '144p',
        disablePlayerGradients: false,
        disablePlayerWatermarkAndAnnotations: false,
        removeInfoAndPlayerCards: false,
        removeEndScreen: false,

        // ⚙️ OYO Settings
        showSettingsButton: true,
        language: /^ru\b/i.test(navigator.language || '') ? 'ru' : 'en',
        accentColor: 'red',
    };

    const ALLOWED_VALUES = {
        maxQuality: QUALITY_ORDER,
        minQuality: QUALITY_ORDER,
        language: ['ru', 'en'],
        accentColor: ['red', 'blue']
    };

    // Returns a complete config: unknown keys are dropped, missing or invalid
    // values fall back to `base`. Used for both stored and imported settings.
    function sanitizeConfig(raw, base = DEFAULT_CONFIG) {
        const result = { ...base };
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;

        for (const key of Object.keys(DEFAULT_CONFIG)) {
            if (!Object.prototype.hasOwnProperty.call(raw, key)) continue;
            const value = raw[key];
            if (typeof value !== typeof DEFAULT_CONFIG[key]) continue;
            if (ALLOWED_VALUES[key] && !ALLOWED_VALUES[key].includes(value)) continue;
            result[key] = value;
        }

        if (QUALITY_ORDER.indexOf(result.minQuality) > QUALITY_ORDER.indexOf(result.maxQuality)) {
            result.minQuality = result.maxQuality;
        }
        return result;
    }

    function loadConfig() {
        try {
            const raw = GM_getValue('ytOptimizerConfig', null);
            return sanitizeConfig(typeof raw === 'string' ? JSON.parse(raw) : raw);
        } catch (e) {
            return { ...DEFAULT_CONFIG };
        }
    }

    function saveConfig(config) {
        try {
            GM_setValue('ytOptimizerConfig', JSON.stringify(sanitizeConfig(config)));
            return true;
        } catch (e) {
            return false;
        }
    }

    let CONFIG = loadConfig();

    // ============================================================================
    // CODEC & FPS RESTRICTIONS (h264ify style)
    // ============================================================================
    function applyCodecRestrictions() {
        if (!CONFIG.blockNonH264 && !CONFIG.limitFps30) return;

        const DISALLOWED_TYPES_REGEX = /webm|vp0?8|vp0?9|av01/i;
        const FRAME_RATE_REGEX = /framerate=(\d+)/;

        for (const name of ['MediaSource', 'ManagedMediaSource']) {
            const mediaSource = pageWindow[name];
            if (!mediaSource || typeof mediaSource.isTypeSupported !== 'function') continue;

            const originalIsTypeSupported = mediaSource.isTypeSupported.bind(mediaSource);

            mediaSource.isTypeSupported = (type) => {
                if (typeof type !== 'string') return false;

                if (CONFIG.blockNonH264 && DISALLOWED_TYPES_REGEX.test(type)) {
                    return false;
                }

                if (CONFIG.limitFps30) {
                    const frameRateMatch = FRAME_RATE_REGEX.exec(type);
                    if (frameRateMatch && parseInt(frameRateMatch[1], 10) > 30) {
                        return false;
                    }
                }

                return originalIsTypeSupported(type);
            };
        }
    }

    // ============================================================================
    // CSS INJECTION
    // ============================================================================
    // At document-start <html> itself may not have been parsed yet.
    function injectStyle(id, css) {
        if (!document.documentElement) {
            new MutationObserver((mutations, observer) => {
                if (!document.documentElement) return;
                observer.disconnect();
                injectStyle(id, css);
            }).observe(document, { childList: true });
            return;
        }

        let style = document.getElementById(id);
        if (!style) {
            style = document.createElement('style');
            style.id = id;
            (document.head || document.documentElement).appendChild(style);
        }
        if (style.textContent !== css) {
            style.textContent = css;
        }
    }

    function injectAdvancedCSS() {
        const rules = [];
        const hide = (...selectors) => {
            rules.push(`${selectors.join(',\n')} { display: none !important; }`);
        };

        // ===== ADS =====
        // Never hide .video-ads / .ytp-ad-module: the player puts the Skip
        // button there, while the ad itself keeps playing.
        if (CONFIG.removeAds) {
            hide(
                'ytd-action-companion-ad-renderer',
                'ytd-display-ad-renderer',
                'ytd-video-masthead-ad-advertiser-info-renderer',
                'ytd-video-masthead-ad-primary-video-renderer',
                'ytd-in-feed-ad-layout-renderer',
                'ytd-ad-slot-renderer',
                'ytd-ads-engagement-panel-content-renderer',
                'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
                'ytd-rich-item-renderer:has(ytd-ad-slot-renderer)',
                '.ytd-video-masthead-ad-v3-renderer',
                '#player-ads',
                'yt-about-this-ad-renderer',
                'ad-slot-renderer',
                '#masthead-ad',
                'ytm-promoted-sparkles-web-renderer',
                '.ytp-ad-overlay-container'
            );
        }

        // ===== SHORTS =====
        if (CONFIG.removeShorts) {
            hide(
                'ytd-reel-shelf-renderer',
                'ytd-rich-shelf-renderer[is-shorts]',
                'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])',
                'ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model)',
                '.ytGridShelfViewModelHost:has(ytm-shorts-lockup-view-model)',
                'ytm-shorts-lockup-view-model',
                'ytd-reel-item-renderer',
                '#shorts-container',
                ...['ytd-video-renderer', 'ytd-rich-item-renderer', 'ytd-grid-video-renderer', 'ytd-compact-video-renderer', 'yt-lockup-view-model']
                    .map(tag => `${tag}:has(a[href^="/shorts/"])`),
                'ytd-guide-entry-renderer:has(a[title="Shorts"])',
                'ytd-mini-guide-entry-renderer:has(a[href="/shorts/"])',
                'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
                'yt-tab-shape[tab-title="Shorts"]',
                'ytm-reel-shelf-renderer',
                'ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model)',
                'ytm-pivot-bar-item-renderer:has(> .pivot-shorts)'
            );
        }

        if (CONFIG.simplifyUI) {
            hide(
                '.ytp-fullscreen-grid-active.html5-video-player.ended-mode .ytp-fullscreen-grid-main-content',
                '#comment-teaser',
                'ytd-horizontal-card-list-renderer[modern-chapters][card-list-style=HORIZONTAL_CARD_LIST_STYLE_TYPE_ENGAGEMENT_PANEL_SECTION]',
                'ytd-video-description-infocards-section-renderer > #header',
                'ytd-video-description-infocards-section-renderer > #action-buttons',
                '#social-links.ytd-video-description-infocards-section-renderer',
                '#secondary',
                '#related',
                'ytd-watch-next-secondary-results-renderer',
                'ytd-mini-guide-renderer.ytd-app.style-scope',
                '#buttons > ytd-button-renderer.ytd-masthead.style-scope',
                '#voice-search-button',
                '#clarify-box',
                'img[src*="tia.png"]',
                '#country-code'
            );

            rules.push(`
            ytd-video-description-infocards-section-renderer { border-top: 0 !important; }
            ytd-watch-metadata.ytd-watch-flexy { padding-bottom: 36px !important; }
            input.ytSearchboxComponentInput[name="search_query"]::placeholder {
                color: transparent !important;
            }
        `);
        }

        if (CONFIG.removeComments) {
            hide('#comments', 'ytd-comments', 'ytd-comment-thread-renderer', '#comment-teaser');
        }

        if (CONFIG.disablePlayerGradients) {
            rules.push('.ytp-gradient-top,.ytp-gradient-bottom{height:0!important;padding:0!important;}');
        }

        if (CONFIG.disablePlayerWatermarkAndAnnotations) {
            hide('.ytp-watermark', '.annotation', '.iv-branding', '.video-annotations');
        }

        if (CONFIG.disableBlurEffects) {
            rules.push(`
            ytm-mobile-topbar-renderer.frosted-glass,
            ytm-pivot-bar-renderer.frosted-glass,
            ytm-feed-filter-chip-bar-renderer.frosted-glass,
            #background.ytd-masthead, #frosted-glass.ytd-app {
                background: var(--yt-spec-base-background) !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
            }
        `);
        }

        if (CONFIG.disableShadows) {
            rules.push('ytd-app *{box-shadow:none!important;text-shadow:none!important;}');
        }

        if (CONFIG.disableNotifications) {
            hide('ytd-notification-topbar-button-renderer');
        }

        // ===== PROMO =====
        // Guide entries carry no attributes of their own, so match the link inside.
        if (CONFIG.removePromo) {
            hide(
                'ytd-merch-shelf-renderer',
                'ytd-statement-banner-renderer',
                'yt-mealbar-promo-renderer',
                ...['a[href^="/premium"]', 'a[title*="Premium"]', 'a[href*="//music.youtube.com"]', 'a[href*="youtubekids.com"]',
                    'a[href*="/feed/courses_destination"]', 'a[href*="/podcasts"]', 'a[href^="/labs"]']
                    .map(link => `ytd-guide-entry-renderer:has(${link})`),
                '#footer.ytd-guide-renderer'
            );
        }

        if (CONFIG.removeInfoAndPlayerCards) {
            hide('ytd-video-description-infocards-section-renderer', '.ytp-ce-element', '.ytp-cards-teaser');
        }
        if (CONFIG.removeEndScreen) {
            hide(
                '.html5-endscreen',
                '.ytp-endscreen-content',
                '.html5-video-player.ended-mode .ytp-fullscreen-grid'
            );
        }
        if (CONFIG.removeLiveChat) {
            hide('ytd-live-chat-frame', '#chat', '#live-chat-iframe');
        }

        if (rules.length) {
            injectStyle('yt-optimizer-advanced-css', rules.join('\n'));
        }
    }

    // ============================================================================
    // ANIMATION DISABLER
    // ============================================================================
    const ANIMATIONS_CSS = `
    /* Disable most UI animations & transitions */
    html {
        scroll-behavior: auto !important;
    }

    ytd-app *,
        ytm-app *,
            #content *,
                #page-manager * {
                    animation: none !important;
                    transition: none !important;
                }

    /* Keep player stable */
    video,
        ytd-player,
        .html5-video-player,
            #movie_player {
                animation: initial !important;
                transition: initial !important;
            }

    /* Allow minimal button feedback */
    ytd-button-renderer,
        yt-icon-button,
        button,
        [role="button"] {
            transition: opacity 0.1s !important;
        }
    `;

    function disableAnimations() {
        if (CONFIG.disableAnimations) {
            injectStyle('yt-optimizer-animations', ANIMATIONS_CSS);
        }
    }

    // ============================================================================
    // NAVIGATION HELPERS
    // ============================================================================
    // YouTube is a SPA: every feature below is initialized exactly once and
    // reacts to navigation events itself, so nothing piles up between videos.
    const isWatchPage = () => location.pathname === '/watch';

    function onNavigate(callback) {
        document.addEventListener('yt-navigate-finish', callback);
    }

    function onDomReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    // ============================================================================
    // SHORTS REDIRECT
    // ============================================================================
    function redirectShorts() {
        if (!CONFIG.redirectShorts || !IS_TOP_FRAME) return;

        const redirect = () => {
            const match = /^\/shorts\/([\w-]{11})/.exec(location.pathname);
            if (match) location.replace(`/watch?v=${match[1]}`);
        };

        redirect();
        document.addEventListener('yt-navigate-start', redirect);
        onNavigate(redirect);
    }

    // ============================================================================
    // NOTIFICATION TITLE CLEANER
    // ============================================================================
    function cleanNotificationTitles() {
        if (!CONFIG.disableNotifications) return;

        const proto = pageWindow.Document.prototype;
        const desc = Object.getOwnPropertyDescriptor(proto, 'title');
        if (!desc || !desc.set || !desc.get) return;

        Object.defineProperty(proto, 'title', {
            get() {
                return desc.get.call(this);
            },
            set(newValue) {
                return desc.set.call(this, String(newValue).replace(/^\(\d+\+?\)\s*/, ''));
            },
            configurable: true,
            enumerable: true
        });
    }

    // ============================================================================
    // URL PARAMETER CLEANER
    // ============================================================================
    function cleanUrlParameters() {
        const clean = () => {
            const search = location.search.replace(/([?&])pp=[^&]*(&|$)/, (match, before, after) => (after ? before : ''));
            if (search !== location.search) {
                history.replaceState(history.state, '', location.pathname + search + location.hash);
            }
        };

        for (const event of ['yt-navigate-start', 'yt-page-data-fetched', 'yt-navigate-finish']) {
            document.addEventListener(event, clean);
        }
    }

    // ============================================================================
    // PAUSE ON LOAD
    // ============================================================================
    function pauseOnLoad() {
        if (!CONFIG.pauseOnLoad || !IS_TOP_FRAME) return;

        const PROTECTION_MS = 15000;
        const PLAY_KEYS = new Set([' ', 'k', 'K', 'л', 'Л', 'MediaPlayPause', 'MediaPlay']);
        let protectedUntil = 0;
        let videoId = null;

        const pause = (video) => {
            if (Date.now() < protectedUntil && !video.paused) video.pause();
        };

        const arm = () => {
            const id = isWatchPage() ? new URLSearchParams(location.search).get('v') : null;
            if (id === videoId) return;
            videoId = id;
            protectedUntil = id ? Date.now() + PROTECTION_MS : 0;

            const video = document.querySelector('#movie_player video');
            if (video) pause(video);
        };

        const release = () => {
            protectedUntil = 0;
        };

        // Media events do not bubble, but they do go through the capture phase.
        for (const event of ['play', 'playing']) {
            document.addEventListener(event, (e) => {
                if (e.target.closest && e.target.closest('#movie_player')) pause(e.target);
            }, true);
        }

        // Only real user input lifts the protection, not synthetic clicks.
        document.addEventListener('click', (e) => {
            if (e.isTrusted && e.target.closest && e.target.closest('#movie_player')) release();
        }, true);
        document.addEventListener('keydown', (e) => {
            if (!e.isTrusted || !PLAY_KEYS.has(e.key)) return;
            if (e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
            release();
        }, true);

        arm();
        onNavigate(arm);
    }

    // ============================================================================
    // AUTOPLAY DISABLER
    // ============================================================================
    function disableAutoplay() {
        if (!CONFIG.disableAutoplay || !IS_TOP_FRAME) return;

        const CHECK_INTERVAL_MS = 500;
        const CHECK_COUNT = 20;
        let timer = 0;

        const stop = () => {
            clearInterval(timer);
            timer = 0;
        };

        // The player restores its toggle some time after navigation, so check
        // it for a few seconds instead of watching every DOM mutation.
        const start = () => {
            stop();
            if (!isWatchPage()) return;

            let checksLeft = CHECK_COUNT;
            timer = setInterval(() => {
                const toggle = document.querySelector('#movie_player .ytp-autonav-toggle-button');
                // A slow page must not use up the checks before the player is there.
                if (!toggle) return;
                if (toggle.getAttribute('aria-checked') === 'true') toggle.click();
                if (--checksLeft <= 0) stop();
            }, CHECK_INTERVAL_MS);
        };

        // Respect the user turning autoplay back on for the current video.
        document.addEventListener('click', (e) => {
            if (e.isTrusted && e.target.closest && e.target.closest('.ytp-autonav-toggle')) stop();
        }, true);

        // Channel trailers
        document.addEventListener('play', (e) => {
            if (e.target.closest && e.target.closest('ytd-channel-video-player-renderer')) {
                e.target.autoplay = false;
                e.target.pause();
            }
        }, true);

        onDomReady(start);
        onNavigate(start);
    }

    // ============================================================================
    // VIDEO QUALITY LIMITER
    // ============================================================================
    // Setting a quality range makes the player pin the top of that range and
    // leave Auto. So Auto keeps working while it stays within the limits, and
    // the player is corrected only when it goes outside of them.
    function limitVideoQuality() {
        if (!CONFIG.limitVideoQuality) return;

        const LEVELS = ['tiny', 'small', 'medium', 'large', 'hd720', 'hd1080', 'hd1440', 'hd2160', 'highres'];
        const HEIGHTS = QUALITY_ORDER.map(q => parseInt(q, 10));
        const minIndex = QUALITY_ORDER.indexOf(CONFIG.minQuality);
        const maxIndex = QUALITY_ORDER.indexOf(CONFIG.maxQuality);
        const inRange = (index) => index >= minIndex && index <= maxIndex;

        let player = null;

        // The level that fits the player's size, limited to the chosen range.
        function pickLevel() {
            const available = player.getAvailableQualityLevels()
                .map(level => LEVELS.indexOf(level))
                .filter(index => index !== -1)
                .sort((a, b) => a - b);
            if (!available.length) return -1;

            const allowed = available.filter(inRange);
            if (!allowed.length) {
                return available[0] > maxIndex ? available[0] : available[available.length - 1];
            }

            const height = player.clientHeight * (window.devicePixelRatio || 1);
            const fitting = allowed.find(index => HEIGHTS[index] >= height);
            return fitting === undefined ? allowed[allowed.length - 1] : fitting;
        }

        function enforce() {
            try {
                const current = LEVELS.indexOf(player.getPlaybackQuality());
                if (current === -1 || inRange(current)) return;

                const target = pickLevel();
                if (target !== -1 && target !== current) {
                    player.setPlaybackQualityRange(LEVELS[target], LEVELS[target]);
                }
            } catch (e) {}
        }

        function markMenuItems(settingsMenu) {
            settingsMenu.querySelectorAll('.ytp-quality-menu .ytp-menuitem').forEach(item => {
                const match = /(\d+)p/.exec(item.textContent);
                if (!match) return;
                const index = HEIGHTS.indexOf(parseInt(match[1], 10));
                if (index === -1) return;

                const allowed = inRange(index);
                item.style.pointerEvents = allowed ? '' : 'none';
                item.style.opacity = allowed ? '' : '0.4';
            });
        }

        function attach() {
            const found = document.getElementById('movie_player');
            if (!found || typeof found.getPlaybackQuality !== 'function') return false;

            if (found !== player) {
                player = found;
                player.addEventListener('onPlaybackQualityChange', enforce);
                player.addEventListener('onStateChange', enforce);

                const settingsMenu = player.querySelector('.ytp-settings-menu');
                if (settingsMenu) {
                    new MutationObserver(() => markMenuItems(settingsMenu))
                        .observe(settingsMenu, { childList: true, subtree: true });
                }
            }
            enforce();
            return true;
        }

        let timer = 0;
        function waitForPlayer() {
            clearInterval(timer);
            if (attach()) return;
            let attemptsLeft = 60;
            timer = setInterval(() => {
                if (attach() || --attemptsLeft <= 0) clearInterval(timer);
            }, 250);
        }

        onDomReady(waitForPlayer);
        onNavigate(waitForPlayer);
    }

    // ============================================================================
    // SETTINGS UI - LOCALIZATION DATA
    // ============================================================================
    const CATEGORY_IDS = ['performance', 'appearance', 'blocking', 'player', 'settings'];

    const CATEGORY_TITLES = {
        performance: { en: '⚡ Performance', ru: '⚡ Производительность' },
        appearance: { en: '🎨 Appearance & Layout', ru: '🎨 Внешний вид и макет' },
        blocking: { en: '🚫 Content Blocking', ru: '🚫 Блокировка контента' },
        player: { en: '🎬 Player', ru: '🎬 Плеер' },
        settings: { en: '⚙️ OYO Settings', ru: '⚙️ Настройки OYO' }
    };

    const QUALITY_OPTIONS = [
        { value: '144p', label: '144p' },
        { value: '240p', label: '240p' },
        { value: '360p', label: '360p' },
        { value: '480p', label: '480p' },
        { value: '720p', label: '720p (HD)' },
        { value: '1080p', label: '1080p (Full HD)' },
        { value: '1440p', label: '1440p (2K)' },
        { value: '2160p', label: '2160p (4K)' },
        { value: '4320p', label: '4320p (8K)' }
    ];

    const CATEGORY_SETTINGS = {
        performance: ['disableAnimations', 'blockNonH264', 'limitFps30'],
        appearance: ['simplifyUI', 'disableBlurEffects', 'disableShadows', 'disableNotifications'],
        blocking: ['removeAds', 'removeShorts', 'redirectShorts', 'removeComments', 'removeLiveChat', 'removePromo'],
        player: ['disableAutoplay', 'pauseOnLoad', 'limitVideoQuality', 'maxQuality', 'minQuality', 'disablePlayerGradients', 'disablePlayerWatermarkAndAnnotations', 'removeInfoAndPlayerCards', 'removeEndScreen'],
        settings: ['showSettingsButton', 'accentColor']
    };

    const SELECT_SETTINGS = {
        maxQuality: { options: 'quality', disabledWhen: 'limitVideoQuality' },
        minQuality: { options: 'quality', disabledWhen: 'limitVideoQuality' },
        accentColor: { options: 'color' }
    };

    const SETTINGS_I18N = {
        disableAnimations: { en: { label: 'Disable animations', description: 'Removes all CSS animations and transitions' }, ru: { label: 'Отключить анимации', description: 'Убирает все CSS-анимации и переходы' } },
        blockNonH264: { en: { label: 'Block VP8/VP9/AV1 codecs', description: 'Force H.264 (reduces CPU load). Quality will be limited to 1080p' }, ru: { label: 'Блокировать кодеки VP8/VP9/AV1', description: 'Принудительно H.264 (снижает нагрузку на процессор). Качество будет не выше 1080p' } },
        limitFps30: { en: { label: 'Limit video to 30 FPS', description: 'Blocks high frame rate streams (reduces CPU load). 60 FPS videos may lose their highest qualities' }, ru: { label: 'Ограничить видео до 30 FPS', description: 'Запрещает потоки с высокой частотой кадров (снижает нагрузку на процессор). У видео 60 FPS могут пропасть высокие качества' } },

        simplifyUI: { en: { label: 'Simplify interface', description: 'Minimalist YouTube experience' }, ru: { label: 'Упростить интерфейс', description: 'Минималистичный YouTube' } },
        disableBlurEffects: { en: { label: 'Disable blur effects', description: 'Removes background blur' }, ru: { label: 'Отключить эффекты размытия', description: 'Убирает фоновое размытие' } },
        disableShadows: { en: { label: 'Disable shadows', description: 'Removes shadow effects' }, ru: { label: 'Отключить тени', description: 'Убирает эффекты теней' } },
        disableNotifications: { en: { label: 'Disable notifications', description: 'Hides notification badges' }, ru: { label: 'Отключить уведомления', description: 'Скрывает значки уведомлений' } },

        removeAds: { en: { label: 'Hide ad blocks', description: 'Hides ad banners on pages. Does not block ads inside videos: use uBlock Origin for that' }, ru: { label: 'Скрыть рекламные блоки', description: 'Скрывает рекламные баннеры на страницах. Рекламу внутри видео не блокирует, для неё нужен uBlock Origin' } },
        removeShorts: { en: { label: 'Remove Shorts', description: 'Hides Shorts in feeds, search and the sidebar' }, ru: { label: 'Убрать Shorts', description: 'Скрывает Shorts в лентах, поиске и боковом меню' } },
        redirectShorts: { en: { label: 'Open Shorts in the regular player', description: 'Shorts links open as normal videos' }, ru: { label: 'Открывать Shorts в обычном плеере', description: 'Ссылки на Shorts открываются как обычные видео' } },
        removeComments: { en: { label: 'Remove comments', description: 'Hides comment sections' }, ru: { label: 'Убрать комментарии', description: 'Скрывает раздел комментариев' } },
        removeLiveChat: { en: { label: 'Remove live chat', description: 'Hides live chat on streams' }, ru: { label: 'Убрать чат трансляций', description: 'Скрывает чат на стримах' } },
        removePromo: { en: { label: 'Remove promotions', description: 'Hides Premium, YouTube Music, Kids and other promo links' }, ru: { label: 'Убрать промо', description: 'Скрывает ссылки на Premium, YouTube Music, YouTube Детям и другие промо-блоки' } },

        disableAutoplay: { en: { label: 'Disable autoplay', description: 'Prevents the next video from starting automatically' }, ru: { label: 'Отключить автовоспроизведение', description: 'Предотвращает автоматическое воспроизведение следующего видео' } },
        pauseOnLoad: { en: { label: 'Pause video on page load', description: 'Pauses the video when you open its page, until you click the player or press Space or K' }, ru: { label: 'Пауза при загрузке видео', description: 'Ставит видео на паузу при открытии страницы, пока вы не нажмёте на плеер, пробел или K' } },
        limitVideoQuality: { en: { label: 'Limit video quality', description: 'Keeps Auto quality within the chosen range' }, ru: { label: 'Ограничить качество видео', description: 'Удерживает автоматическое качество в выбранном диапазоне' } },
        maxQuality: { en: { label: 'Maximum quality' }, ru: { label: 'Максимальное качество' } },
        minQuality: { en: { label: 'Minimum quality' }, ru: { label: 'Минимальное качество' } },
        disablePlayerGradients: { en: { label: 'Disable player gradients', description: 'Removes top/bottom gradients' }, ru: { label: 'Отключить градиенты плеера', description: 'Убирает верхние/нижние градиенты' } },
        disablePlayerWatermarkAndAnnotations: { en: { label: 'Disable watermark and annotations', description: 'Hides YouTube watermark and annotations' }, ru: { label: 'Отключить водяной знак и аннотации', description: 'Скрывает водяной знак YouTube и аннотации' } },
        removeInfoAndPlayerCards: { en: { label: 'Remove info and player cards', description: 'Removes video info and player cards' }, ru: { label: 'Убрать карточки информации', description: 'Удаляет информационные карточки в плеере' } },
        removeEndScreen: { en: { label: 'Remove end screen', description: 'Hides end screen recommendations' }, ru: { label: 'Убрать конечный экран', description: 'Скрывает рекомендации в конце видео' } },

        showSettingsButton: { en: { label: 'Show settings button', description: 'Displays floating settings button' }, ru: { label: 'Показать кнопку настроек', description: 'Отображает плавающую кнопку настроек' } },
        accentColor: { en: { label: 'Interface color' }, ru: { label: 'Цвет интерфейса' } }
    };

    // ============================================================================
    // SETTINGS UI
    // ============================================================================
    class SettingsUI {
        constructor() {
            this.isOpen = false;
            this.modal = null;
            this.overlay = null;
            this.settingsButton = null;
            this.isFullscreen = false;
            this.applyTimeout = null;

            this.cachedElements = new Map();
            this.activeTab = CONFIG.language === 'ru' ? '⚡ Производительность' : '⚡ Performance';
            this.currentLanguage = CONFIG.language || 'ru';

            this.activeCategoryId = 'performance';

            this.initialConfig = null;
            this.workingConfig = null;
            this.hasChanges = false;
            this.searchInput = null;
            this.searchTerm = '';
            this.tabChangeMap = new Map();

            this.tooltip = null;
            this.tooltipTarget = null;

            this.searchActive = false;
            this.previousActiveTab = this.activeTab;
            this.parentChildMap = this.buildParentChildMap();

            this.handleEscapeKey = this.handleEscapeKey.bind(this);
            this.handleOverlayClick = this.handleOverlayClick.bind(this);

            this.initialize();
        }

        buildParentChildMap() {
            return {
                'limitVideoQuality': ['maxQuality', 'minQuality']
            };
        }

        getCategories() {
            const lang = this.currentLanguage === 'ru' ? 'ru' : 'en';

            const optionsByType = {
                quality: QUALITY_OPTIONS,
                color: [
                    { value: 'red', label: lang === 'ru' ? 'Красный' : 'Red' },
                    { value: 'blue', label: lang === 'ru' ? 'Синий' : 'Blue' }
                ]
            };

            const result = {};

            CATEGORY_IDS.forEach(catId => {
                const title = CATEGORY_TITLES[catId][lang];

                result[title] = CATEGORY_SETTINGS[catId].map(key => {
                    const i18n = SETTINGS_I18N[key][lang];
                    const select = SELECT_SETTINGS[key];

                    if (select) {
                        return {
                            type: 'select',
                            key,
                            label: i18n.label,
                            options: optionsByType[select.options],
                            disabled: select.disabledWhen ? !(this.workingConfig || CONFIG)[select.disabledWhen] : false
                        };
                    }

                    return { key, label: i18n.label, description: i18n.description };
                });
            });

            return result;
        }

        getAllSettings() {
            const categories = this.getCategories();
            const all = [];
            for (const cat in categories) {
                all.push(...categories[cat]);
            }
            return all;
        }

        filterSettingsWithChildren(settings, term) {
            if (!term) return [];
            const lowerTerm = term.toLowerCase();
            const matchedKeys = new Set();
            const parentChild = this.parentChildMap;
            const allSettings = this.getAllSettings();
            const keyToSetting = {};
            allSettings.forEach(s => { if (s.key) keyToSetting[s.key] = s; });

            allSettings.forEach(s => {
                if (!s.key) return;
                const label = s.label.toLowerCase();
                const desc = (s.description || '').toLowerCase();
                if (label.includes(lowerTerm) || desc.includes(lowerTerm)) {
                    matchedKeys.add(s.key);
                    if (parentChild[s.key]) {
                        parentChild[s.key].forEach(childKey => matchedKeys.add(childKey));
                    }
                }
            });

            const result = [];
            matchedKeys.forEach(key => {
                const setting = keyToSetting[key];
                if (setting) result.push(setting);
            });
            return result;
        }

        updateWarningIcon(container, key) {
            if (!container) return;
            const warningSpan = container.querySelector('.ytoo-warning');
            if (!warningSpan) return;

            const isChanged = this.initialConfig && (this.workingConfig[key] !== this.initialConfig[key]);

            if (isChanged) {
                warningSpan.style.display = 'inline-block';
            } else {
                warningSpan.style.display = 'none';
            }
        }

        injectStyles() {
            const root = document.documentElement;
            if (!root.style.getPropertyValue('--ytoo-primary')) {
                this.updateCSSVariables(CONFIG.accentColor);
            }

            const styles = `
            .ytoo-modal-overlay {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.7);
                z-index: 9998;
                opacity: 0;
                transition: opacity 0.3s ease;
            }

            .ytoo-modal {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: #0f0f0f;
                color: white;
                border-radius: 12px;
                padding: 12px;
                width: 90%;
                max-width: 500px;
                height: 545px;
                max-height: 545px;
                overflow: hidden;
                z-index: 9999;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
                opacity: 0;
                transition: opacity 0.3s ease;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
                font-size: 14px;
                line-height: 1.5;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
                text-rendering: optimizeLegibility;
            }

            .ytoo-modal-content {
                height: 100%;
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }

            .ytoo-header {
                margin-bottom: 10px;
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }

            .ytoo-title-container {
                display: flex;
                align-items: center;
                gap: 8px;
                flex-grow: 1;
            }

            .ytoo-title {
                margin: 0;
                color: #fff;
                font-size: 20px;
                display: flex;
                align-items: center;
                gap: 8px;
            }

            .ytoo-title-icon {
                background: linear-gradient(135deg, var(--ytoo-gradient-start), var(--ytoo-gradient-end));
                width: 28px;
                height: 28px;
                border-radius: 6px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
                line-height: 1;
            }

            .ytoo-version {
                margin: 0;
                color: #aaa;
                font-size: 12px;
            }

            .ytoo-header-buttons {
                display: flex;
                align-items: center;
                gap: 8px;
            }

            .ytoo-lang-switch {
                background: #2a2a2a;
                border: 1px solid #444;
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
                cursor: pointer;
                transition: background 0.2s;
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                line-height: 1;
                height: 24px;
                box-sizing: border-box;
            }

            .ytoo-lang-switch:hover {
                background: #3a3a3a;
            }

            .ytoo-close-btn {
                background: none;
                border: none;
                color: #aaa;
                font-size: 24px;
                line-height: 1;
                cursor: pointer;
                padding: 0 4px;
                transition: color 0.2s;
            }

            .ytoo-close-btn:hover {
                color: #fff;
            }

            .ytoo-search-box {
                margin-bottom: 8px;
                padding: 0px;
                flex-shrink: 0;
            }

            .ytoo-search-box input {
                width: 100%;
                padding: 4px 8px;
                background: #2a2a2a;
                border: 1px solid #444;
                color: white;
                border-radius: 4px;
                font-size: 12px;
                outline: none;
                transition: border-color 0.2s;
                box-sizing: border-box;
            }
            .ytoo-search-box input:focus {
                border-color: var(--ytoo-primary);
            }

            .ytoo-tabs-container {
                margin-bottom: 8px;
                flex-grow: 1;
                display: flex;
                flex-direction: column;
                min-height: 0;
                overflow: hidden;
            }

            .ytoo-tabs-header {
                display: flex;
                flex-wrap: wrap;
                margin-bottom: 8px;
                gap: 4px;
                padding-bottom: 5px;
                flex-shrink: 0;
            }

            .ytoo-tab-button {
                padding: 5px 10px;
                background: rgba(255,255,255,0.05);
                border: 1px solid rgba(255,255,255,0.1);
                border-radius: 6px;
                color: white;
                cursor: pointer;
                font-size: 12px;
                transition: background-color 0.2s ease, border-color 0.2s ease;
                flex: 0 1 auto;
                white-space: nowrap;
                position: relative;
            }

            .ytoo-tab-button:hover {
                background: rgba(255,255,255,0.1);
            }

            .ytoo-tab-button.active {
                background: rgba(var(--ytoo-accent-rgb), 0.2);
                border: 1px solid rgba(var(--ytoo-accent-rgb), 0.3);
            }

            .ytoo-tab-indicator {
                position: absolute;
                top: 2px;
                right: 2px;
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #FFD700;
                display: none;
            }
            .ytoo-tab-button.has-changes .ytoo-tab-indicator {
                display: block;
            }

            .ytoo-tab-content {
                background: #1a1a1a;
                border-radius: 8px;
                padding: 10px;
                flex-grow: 1;
                overflow-y: auto;
                min-height: 0;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }

            .ytoo-setting-container {
                margin-bottom: 0;
                padding: 8px;
                background: #2a2a2a;
                border-radius: 8px;
                border-left: 3px solid var(--ytoo-primary);
                border: 1px solid #3a3a3a;
                transition: background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
                display: flex;
                align-items: center;
                position: relative;
            }

            .ytoo-setting-container:hover {
                background: #333;
            }

            .ytoo-setting-container.disabled {
                opacity: 0.5;
                border-left-color: #666;
            }

            .ytoo-setting-container.checked {
                border-left-color: var(--ytoo-primary);
            }

            .ytoo-setting-row {
                display: flex;
                align-items: center;
                flex: 1;
                width: 100%;
            }

            .ytoo-checkbox-container {
                flex-shrink: 0;
                margin-right: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                line-height: 0;
                width: 16px;
                height: 16px;
            }

            .ytoo-checkbox {
                width: 16px !important;
                height: 16px !important;
                margin: 0 !important;
                cursor: pointer;
                accent-color: var(--ytoo-primary);
                flex-shrink: 0;
                box-sizing: border-box;
            }

            .ytoo-content-container {
                flex-grow: 1;
            }

            .ytoo-setting-label {
                display: block;
                font-weight: 600;
                color: #fff;
                margin-bottom: 3px;
                cursor: pointer;
                font-size: 13px;
            }

            .ytoo-setting-description {
                font-size: 12px;
                color: #aaa;
                line-height: 1.3;
                font-weight: 400;
            }

            .ytoo-warning {
                display: none;
                margin-left: 8px;
                width: 18px;
                height: 18px;
                border-radius: 50%;
                background-color: #FFD700;
                color: #000;
                font-size: 14px;
                font-weight: bold;
                text-align: center;
                line-height: 18px;
                cursor: help;
                flex-shrink: 0;
            }

            .ytoo-status-container {
                flex-shrink: 0;
                margin-left: 8px;
                display: flex;
                align-items: center;
                justify-content: center;
                line-height: 0;
            }

            .ytoo-status-dot {
                display: inline-block;
                width: 10px;
                height: 10px;
                border-radius: 50%;
                background: #666;
                margin-right: 5px;
                flex-shrink: 0;
            }

            .ytoo-status-dot.checked {
                background: var(--ytoo-primary);
            }

            .ytoo-status-text {
                font-size: 10px;
                color: #666;
                font-weight: 600;
                line-height: 1;
            }

            .ytoo-status-text.checked {
                color: var(--ytoo-primary);
            }

            .ytoo-select {
                width: 100%;
                padding: 6px 10px;
                background: #1a1a1a;
                color: white;
                border: 1px solid #444;
                border-radius: 6px;
                font-size: 12px;
                outline: none;
                transition: border-color 0.2s;
                cursor: pointer;
                line-height: 1.2;
                display: flex;
                align-items: center;
            }

            .ytoo-select:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            .ytoo-actions {
                display: flex;
                gap: 8px;
                margin-top: 0;
                padding: 8px 10px;
                flex-shrink: 0;
            }

            .ytoo-apply-btn {
                flex: 1;
                padding: 8px 12px;
                background: linear-gradient(135deg, var(--ytoo-gradient-start), var(--ytoo-gradient-end));
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                transition: transform 0.2s, box-shadow 0.2s;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                min-height: 36px;
            }

            .ytoo-apply-btn:hover:not(:disabled) {
                transform: translateY(-1px);
                box-shadow: 0 4px 10px rgba(var(--ytoo-accent-rgb), 0.3);
            }

            .ytoo-apply-btn:disabled {
                opacity: 0.7;
                cursor: not-allowed;
            }

            .ytoo-reset-btn {
                padding: 8px 12px;
                background: #333;
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 12px;
                cursor: pointer;
                transition: background 0.2s;
                font-weight: 500;
                min-height: 36px;
            }

            .ytoo-reset-btn:hover {
                background: #444;
            }

            .ytoo-notification {
                position: fixed;
                top: 10px;
                right: 10px;
                background: var(--ytoo-primary);
                color: white;
                padding: 10px 16px;
                border-radius: 6px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                z-index: 10001;
                font-size: 12px;
                font-weight: 500;
                transform: translateX(120%);
                transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .ytoo-notification.error {
                background: #f44336;
            }

            .ytoo-settings-button {
                position: fixed;
                bottom: 15px;
                right: 15px;
                z-index: 10000;
                width: 40px;
                height: 40px;
                border-radius: 50%;
                background: linear-gradient(135deg, var(--ytoo-gradient-start), var(--ytoo-gradient-end));
                color: white;
                border: 2px solid white;
                font-size: 20px;
                cursor: pointer;
                transition: transform 0.3s, box-shadow 0.3s;
                display: flex;
                align-items: center;
                justify-content: center;
                user-select: none;
                overflow: hidden;
                line-height: 1;
            }

            .ytoo-settings-button .tooltip {
                position: absolute;
                bottom: 100%;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(0, 0, 0, 0.9);
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 10px;
                white-space: nowrap;
                opacity: 0;
                transition: opacity 0.3s;
                pointer-events: none;
                z-index: 10001;
                margin-bottom: 8px;
            }

            .ytoo-settings-button:hover .tooltip {
                opacity: 1;
            }

            .ytoo-settings-button:hover {
                transform: scale(1.1) rotate(10deg);
            }

            .ytoo-settings-icon {
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100%;
                height: 100%;
            }

            .ytoo-custom-tooltip {
                position: fixed;
                background: rgba(0, 0, 0, 0.9);
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 10px;
                white-space: nowrap;
                z-index: 100000;
                pointer-events: none;
                transform: translate(-50%, -100%);
                margin-top: -5px;
            }

            .ytoo-tab-content::-webkit-scrollbar {
                width: 6px;
            }

            .ytoo-tab-content::-webkit-scrollbar-track {
                background: #1a1a1a;
                border-radius: 3px;
            }

            .ytoo-tab-content::-webkit-scrollbar-thumb {
                background: #444;
                border-radius: 3px;
            }

            .ytoo-tab-content::-webkit-scrollbar-thumb:hover {
                background: #555;
            }
        `;

            const style = document.getElementById('ytoo-styles');
            if (style) {
                style.textContent = styles;
            } else {
                const newStyle = document.createElement('style');
                newStyle.id = 'ytoo-styles';
                newStyle.textContent = styles;
                document.head.appendChild(newStyle);
            }
        }

        updateCSSVariables(color) {
            const root = document.documentElement;
            if (color === 'red') {
                root.style.setProperty('--ytoo-primary', '#FF0000');
                root.style.setProperty('--ytoo-gradient-start', '#FF0000');
                root.style.setProperty('--ytoo-gradient-end', '#CC0000');
                root.style.setProperty('--ytoo-accent-rgb', '255, 0, 0');
            } else {
                root.style.setProperty('--ytoo-primary', '#007BA7');
                root.style.setProperty('--ytoo-gradient-start', '#007BA7');
                root.style.setProperty('--ytoo-gradient-end', '#005A7A');
                root.style.setProperty('--ytoo-accent-rgb', '0, 123, 167');
            }
        }

        updateTabIndicators() {
            if (!this.modal) return;
            const categories = this.getCategories();
            const categoryNames = Object.keys(categories);
            const tabButtons = this.modal.querySelectorAll('.ytoo-tab-button');

            const keysPerTab = {};
            categoryNames.forEach(cat => {
                keysPerTab[cat] = categories[cat].map(s => s.key).filter(k => k !== 'language');
            });

            tabButtons.forEach(btn => {
                const cat = btn.dataset.category;
                if (!cat) return;
                const keys = keysPerTab[cat] || [];
                let hasChangesInTab = false;
                for (const key of keys) {
                    if (this.workingConfig[key] !== this.initialConfig?.[key]) {
                        hasChangesInTab = true;
                        break;
                    }
                }
                if (hasChangesInTab) {
                    btn.classList.add('has-changes');
                    if (!btn.querySelector('.ytoo-tab-indicator')) {
                        const indicator = document.createElement('span');
                        indicator.className = 'ytoo-tab-indicator';
                        btn.appendChild(indicator);
                    }
                } else {
                    btn.classList.remove('has-changes');
                    const ind = btn.querySelector('.ytoo-tab-indicator');
                    if (ind) ind.remove();
                }
            });
        }

        filterSettings(settings) {
            if (!this.searchTerm) return settings;
            const term = this.searchTerm.toLowerCase();
            return settings.filter(setting => {
                if (setting.type === 'select') {
                    return setting.label.toLowerCase().includes(term) ||
                           (setting.description && setting.description.toLowerCase().includes(term));
                } else {
                    return setting.label.toLowerCase().includes(term) ||
                           (setting.description && setting.description.toLowerCase().includes(term));
                }
            });
        }

        updateTabContent(container, categoryName) {
            if (this.searchActive && this.searchTerm.trim() !== '') {
                const matched = this.filterSettingsWithChildren(this.getAllSettings(), this.searchTerm);
                const fragment = document.createDocumentFragment();

                if (matched.length === 0) {
                    const noResults = document.createElement('div');
                    noResults.className = 'ytoo-setting-container';
                    noResults.style.textAlign = 'center';
                    noResults.style.padding = '20px';
                    noResults.textContent = this.currentLanguage === 'ru' ? 'Ничего не найдено' : 'No results found';
                    fragment.appendChild(noResults);
                } else {
                    matched.forEach(setting => {
                        const element = this.createSettingElement(setting);
                        fragment.appendChild(element);
                    });
                }

                container.replaceChildren();
                container.appendChild(fragment);
            } else {
                const categories = this.getCategories();
                let settings = categories[categoryName] || [];
                settings = this.filterSettings(settings);

                const fragment = document.createDocumentFragment();

                if (settings.length === 0) {
                    const noResults = document.createElement('div');
                    noResults.className = 'ytoo-setting-container';
                    noResults.style.textAlign = 'center';
                    noResults.style.padding = '20px';
                    noResults.textContent = this.currentLanguage === 'ru' ? 'Ничего не найдено' : 'No results found';
                    fragment.appendChild(noResults);
                } else {
                    settings.forEach(setting => {
                        const element = this.createSettingElement(setting);
                        fragment.appendChild(element);
                    });
                }

                container.replaceChildren();
                container.appendChild(fragment);
            }

            this.updateAllWarnings();
            this.updateTabIndicators();
            this.attachTooltipHandlers();
        }

        showTooltip(text, x, y, target) {
            if (this.tooltip) this.hideTooltip();
            this.tooltip = document.createElement('div');
            this.tooltip.className = 'ytoo-custom-tooltip';
            this.tooltip.textContent = text;
            this.tooltip.style.left = x + 'px';
            this.tooltip.style.top = y + 'px';
            this.tooltipTarget = target || null;
            document.body.appendChild(this.tooltip);
        }

        hideTooltip() {
            if (this.tooltip) {
                this.tooltip.remove();
                this.tooltip = null;
                this.tooltipTarget = null;
            }
        }

        attachTooltipHandlers() {
            const warnings = this.modal.querySelectorAll('.ytoo-warning');
            warnings.forEach(warning => {
                warning.addEventListener('mouseenter', (e) => {
                    const rect = warning.getBoundingClientRect();
                    const tooltipText = this.currentLanguage === 'ru'
                        ? 'Есть не сохраненные изменения'
                        : 'There are unsaved changes';
                    this.showTooltip(tooltipText, rect.left + rect.width / 2, rect.top, e.target);
                });
                warning.addEventListener('mouseleave', () => {
                    this.hideTooltip();
                });
            });

            const langBtn = this.modal.querySelector('.ytoo-lang-switch');
            if (langBtn) {
                langBtn.addEventListener('mouseenter', (e) => {
                    const rect = langBtn.getBoundingClientRect();
                    const tooltipText = this.currentLanguage === 'ru'
                        ? 'Switch to English'
                        : 'Сменить на Русский';
                    this.showTooltip(tooltipText, rect.left + rect.width / 2, rect.top, e.target);
                });
                langBtn.addEventListener('mouseleave', () => {
                    this.hideTooltip();
                });
            }
        }

        close() {
            if (this.hasUnsavedChanges()) {
                this.updateCSSVariables(this.initialConfig.accentColor);
            }

            if (!this.isOpen) return;
            this.hideTooltip();
            this.modal.style.opacity = '0';
            this.overlay.style.opacity = '0';

            setTimeout(() => {
                if (this.modal && this.modal.parentNode) {
                    this.modal.parentNode.removeChild(this.modal);
                }
                if (this.overlay && this.overlay.parentNode) {
                    this.overlay.parentNode.removeChild(this.overlay);
                }
                this.modal = null;
                this.overlay = null;
                this.isOpen = false;
                this.cachedElements.clear();
                this.searchTerm = '';

                this.removeGlobalEventListeners();
            }, 300);
        }

        hasUnsavedChanges() {
            if (!this.initialConfig) return false;
            for (const key in DEFAULT_CONFIG) {
                if (key === 'language') continue;
                if (this.workingConfig[key] !== this.initialConfig[key]) {
                    return true;
                }
            }
            return false;
        }

        closeWithCheck() {
            if (this.hasUnsavedChanges()) {
                const msg = this.currentLanguage === 'ru'
                    ? 'У вас есть несохранённые изменения. Применить сейчас?'
                    : 'You have unsaved changes. Apply now?';
                if (confirm(msg)) {
                    const applyBtn = this.modal.querySelector('#yt-optimizer-apply');
                    if (applyBtn) this.handleApplyClick(applyBtn);
                } else {
                    this.close();
                }
            } else {
                this.close();
            }
        }

        handleEscapeKey(e) {
            if (e.key === 'Escape' && this.isOpen) {
                this.closeWithCheck();
            }
        }

        handleOverlayClick(e) {
            if (e.target === this.overlay && this.isOpen) {
                this.closeWithCheck();
            }
        }

        addGlobalEventListeners() {
            if (this.overlay) {
                this.overlay.addEventListener('click', this.handleOverlayClick);
            }
            document.addEventListener('keydown', this.handleEscapeKey);
        }

        removeGlobalEventListeners() {
            if (this.overlay) {
                this.overlay.removeEventListener('click', this.handleOverlayClick);
            }
            document.removeEventListener('keydown', this.handleEscapeKey);
        }

        createModal() {
            const oldModal = document.querySelector('.ytoo-modal');
            const oldOverlay = document.querySelector('.ytoo-modal-overlay');

            if (oldModal) oldModal.remove();
            if (oldOverlay) oldOverlay.remove();

            this.overlay = document.createElement('div');
            this.overlay.className = 'ytoo-modal-overlay';

            this.modal = document.createElement('div');
            this.modal.className = 'ytoo-modal';
        }

        open() {
            if (this.isOpen) return;

            this.initialConfig = JSON.parse(JSON.stringify(CONFIG));
            this.workingConfig = JSON.parse(JSON.stringify(CONFIG));
            this.hasChanges = false;
            this.searchTerm = '';
            this.searchActive = false;

            this.createModal();

            const content = this.createModalContent();
            this.modal.appendChild(content);

            document.body.appendChild(this.overlay);
            document.body.appendChild(this.modal);

            requestAnimationFrame(() => {
                this.overlay.style.opacity = '1';
                this.modal.style.opacity = '1';
            });

            this.isOpen = true;

            this.addGlobalEventListeners();

            this.setupEventDelegation();

            const searchInput = this.modal.querySelector('.ytoo-search-box input');
            if (searchInput) {
                this.searchInput = searchInput;

                searchInput.addEventListener('input', (e) => {
                    const newTerm = e.target.value;
                    this.searchTerm = newTerm;
                    if (newTerm.trim() !== '') {
                        this.searchActive = true;
                    } else {
                        this.searchActive = false;
                    }
                    const tabContent = this.modal.querySelector('.ytoo-tab-content');
                    if (tabContent) {
                        this.updateTabContent(tabContent, this.activeTab);
                    }
                });

            }

            setTimeout(() => {
                this.updateAllWarnings();
                this.attachTooltipHandlers();
            }, 0);
        }

        updateAllWarnings() {
            if (!this.modal) return;
            const containers = this.modal.querySelectorAll('.ytoo-setting-container');
            containers.forEach(container => {
                const checkbox = container.querySelector('.ytoo-checkbox');
                if (checkbox) {
                    const key = checkbox.id.replace('setting-', '');
                    this.updateWarningIcon(container, key);
                } else {
                    const select = container.querySelector('.ytoo-select');
                    if (select) {
                        const key = select.id.replace('setting-', '');
                        this.updateWarningIcon(container, key);
                    }
                }
            });
        }

        setupEventDelegation() {
            if (!this.modal) return;

            this.modal.addEventListener('click', (e) => {
                const tabBtn = e.target.closest('.ytoo-tab-button');
                if (tabBtn) {
                    e.preventDefault();
                    this.handleTabClick(tabBtn);
                    return;
                }

                if (e.target.closest('#yt-optimizer-apply')) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.handleApplyClick(e.target.closest('#yt-optimizer-apply'));
                    return;
                }

                if (e.target.closest('#yt-optimizer-reset')) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.handleResetClick();
                    return;
                }

                if (e.target.closest('#yt-optimizer-export')) {
                    e.preventDefault();
                    this.exportSettings();
                    return;
                }

                if (e.target.closest('#yt-optimizer-import')) {
                    e.preventDefault();
                    this.chooseImportFile();
                    return;
                }

                if (e.target.closest('.ytoo-close-btn')) {
                    e.preventDefault();
                    this.closeWithCheck();
                    return;
                }

                if (e.target.closest('.ytoo-lang-switch')) {
                    e.preventDefault();
                    this.toggleLanguage();
                    return;
                }
            });

            this.modal.addEventListener('change', (e) => {
                if (e.target.classList.contains('ytoo-checkbox')) {
                    this.handleCheckboxChange(e.target);
                } else if (e.target.classList.contains('ytoo-select')) {
                    this.handleSelectChange(e.target);
                }
            });
        }

        toggleLanguage() {
            const currentActiveId = this.activeCategoryId;

            this.currentLanguage = this.currentLanguage === 'ru' ? 'en' : 'ru';
            this.workingConfig.language = this.currentLanguage;
            this.initialConfig.language = this.currentLanguage;

            // Language applies immediately and must not depend on "Apply".
            CONFIG.language = this.currentLanguage;
            saveConfig(CONFIG);

            if (this.settingsButton) {
                const buttonText = this.currentLanguage === 'ru' ? 'Открыть настройки OYO' : 'Open OYO Settings';
                this.settingsButton.setAttribute('aria-label', buttonText);
                this.settingsButton.querySelector('.tooltip').textContent = buttonText;
            }

            const categories = this.getCategories();
            const categoryNames = Object.keys(categories);
            const categoryIds = CATEGORY_IDS;

            const tabsHeader = this.modal.querySelector('.ytoo-tabs-header');
            if (tabsHeader) {
                tabsHeader.replaceChildren();

                categoryNames.forEach((cat, index) => {
                    const btn = document.createElement('button');
                    btn.className = 'ytoo-tab-button';
                    btn.textContent = cat;
                    btn.dataset.category = cat;
                    btn.dataset.categoryId = categoryIds[index];
                    tabsHeader.appendChild(btn);
                });

                let activeButton = null;
                tabsHeader.querySelectorAll('.ytoo-tab-button').forEach(btn => {
                    if (btn.dataset.categoryId === currentActiveId) {
                        activeButton = btn;
                    }
                });

                if (activeButton) {
                    activeButton.classList.add('active');
                    this.activeTab = activeButton.textContent;
                    this.activeCategoryId = currentActiveId;
                } else {
                    const firstBtn = tabsHeader.querySelector('.ytoo-tab-button');
                    if (firstBtn) {
                        firstBtn.classList.add('active');
                        this.activeTab = firstBtn.textContent;
                        this.activeCategoryId = firstBtn.dataset.categoryId;
                    }
                }
            }

            const tabContent = this.modal.querySelector('.ytoo-tab-content');
            if (tabContent) {
                this.updateTabContent(tabContent, this.activeTab);
            }

            const langBtn = this.modal.querySelector('.ytoo-lang-switch');
            if (langBtn) {
                langBtn.textContent = this.currentLanguage === 'ru' ? 'RU' : 'EN';
            }

            const versionEl = this.modal.querySelector('.ytoo-version');
            if (versionEl) {
                versionEl.textContent = `${this.currentLanguage === 'ru' ? 'Версия' : 'Version'} ${VERSION}`;
            }

            const searchInput = this.modal.querySelector('.ytoo-search-box input');
            if (searchInput) searchInput.placeholder = this.currentLanguage === 'ru' ? 'Поиск...' : 'Search...';

            this.modal.querySelector('#yt-optimizer-export').textContent = this.currentLanguage === 'ru' ? 'Экспорт' : 'Export';
            this.modal.querySelector('#yt-optimizer-import').textContent = this.currentLanguage === 'ru' ? 'Импорт' : 'Import';

            const applyBtn = this.modal.querySelector('#yt-optimizer-apply');
            const resetBtn = this.modal.querySelector('#yt-optimizer-reset');
            if (applyBtn) {
                this.setApplyLabel(applyBtn, 'Применить', 'Apply');
            }
            if (resetBtn) {
                resetBtn.textContent = this.currentLanguage === 'ru' ? 'Сбросить' : 'Reset';
            }

            if (this.tooltip && this.tooltipTarget && document.body.contains(this.tooltipTarget)) {
                let newText = '';
                if (this.tooltipTarget.classList.contains('ytoo-lang-switch')) {
                    newText = this.currentLanguage === 'ru' ? 'Switch to English' : 'Сменить на Русский';
                } else if (this.tooltipTarget.classList.contains('ytoo-warning')) {
                    newText = this.currentLanguage === 'ru' ? 'Есть не сохраненные изменения' : 'There are unsaved changes';
                }
                if (newText) {
                    this.tooltip.textContent = newText;
                }
            }

            try {
                if (typeof GM_unregisterMenuCommand === 'function' && this.menuCommandId !== null && this.menuCommandId !== undefined) {
                    GM_unregisterMenuCommand(this.menuCommandId);
                }
                const menuText = this.currentLanguage === 'ru'
                    ? '⚙ Открыть настройки OYO'
                    : '⚙ Open OYO Settings';
                this.menuCommandId = GM_registerMenuCommand(menuText, () => this.open());
            } catch (e) {}
        }

        handleTabClick(tabButton) {
            if (tabButton.classList.contains('active')) return;

            this.searchActive = false;
            this.searchTerm = '';
            if (this.searchInput) {
                this.searchInput.value = '';
            }

            const tabs = this.modal.querySelectorAll('.ytoo-tab-button');
            tabs.forEach(tab => tab.classList.remove('active'));
            tabButton.classList.add('active');

            this.activeTab = tabButton.textContent;
            this.activeCategoryId = tabButton.dataset.categoryId;

            const tabContent = this.modal.querySelector('.ytoo-tab-content');
            if (tabContent) {
                this.updateTabContent(tabContent, this.activeTab);
            }
        }

        handleCheckboxChange(checkbox) {
            const key = checkbox.id.replace('setting-', '');
            this.workingConfig[key] = checkbox.checked;

            if (key === 'limitVideoQuality') {
                const maxSelect = this.modal.querySelector('#setting-maxQuality');
                const minSelect = this.modal.querySelector('#setting-minQuality');
                if (maxSelect) {
                    maxSelect.disabled = !checkbox.checked;
                    const container = maxSelect.closest('.ytoo-setting-container');
                    if (container) container.classList.toggle('disabled', !checkbox.checked);
                }
                if (minSelect) {
                    minSelect.disabled = !checkbox.checked;
                    const container = minSelect.closest('.ytoo-setting-container');
                    if (container) container.classList.toggle('disabled', !checkbox.checked);
                }
            }

            const container = checkbox.closest('.ytoo-setting-container');
            if (container) {
                const statusDot = container.querySelector('.ytoo-status-dot');
                const statusText = container.querySelector('.ytoo-status-text');

                if (checkbox.checked) {
                    container.classList.add('checked');
                    if (statusDot) statusDot.classList.add('checked');
                    if (statusText) {
                        statusText.classList.add('checked');
                        statusText.textContent = this.currentLanguage === 'ru' ? 'ВКЛ' : 'ON';
                    }
                } else {
                    container.classList.remove('checked');
                    if (statusDot) statusDot.classList.remove('checked');
                    if (statusText) {
                        statusText.classList.remove('checked');
                        statusText.textContent = this.currentLanguage === 'ru' ? 'ВЫКЛ' : 'OFF';
                    }
                }
            }

            this.hasChanges = true;
            this.updateTabIndicators();
            const container2 = checkbox.closest('.ytoo-setting-container');
            if (container2) {
                this.updateWarningIcon(container2, key);
            }
        }

        handleSelectChange(select) {
            const key = select.id.replace('setting-', '');
            this.workingConfig[key] = select.value;

            if (key === 'maxQuality' || key === 'minQuality') {
                const maxVal = key === 'maxQuality' ? select.value : this.workingConfig.maxQuality;
                const minVal = key === 'minQuality' ? select.value : this.workingConfig.minQuality;

                const qualityOrder = QUALITY_ORDER;
                const maxIndex = qualityOrder.indexOf(maxVal);
                const minIndex = qualityOrder.indexOf(minVal);

                if (minIndex > maxIndex) {
                    if (key === 'minQuality') {
                        this.workingConfig.minQuality = maxVal;
                        const minSelect = this.modal.querySelector('#setting-minQuality');
                        if (minSelect) minSelect.value = maxVal;
                    } else if (key === 'maxQuality') {
                        this.workingConfig.maxQuality = minVal;
                        const maxSelect = this.modal.querySelector('#setting-maxQuality');
                        if (maxSelect) maxSelect.value = minVal;
                    }
                }
            }

            if (key === 'accentColor') {
                this.updateCSSVariables(select.value);
            }

            this.hasChanges = true;
            this.updateTabIndicators();
            const container = select.closest('.ytoo-setting-container');
            if (container) {
                this.updateWarningIcon(container, key);
            }
        }

        handleApplyClick(button) {
            if (this.applyTimeout) return;

            this.animateApplyButton(button);

            Object.assign(CONFIG, this.workingConfig);
            const success = saveConfig(CONFIG);

            if (success) {
                const msg = this.currentLanguage === 'ru'
                    ? 'Настройки сохранены! Перезагрузка...'
                    : 'Settings saved! Reloading...';
                this.showNotification(msg, 'success');
                this.applyTimeout = setTimeout(() => {
                    location.reload();
                }, 1500);
                this.hasChanges = false;
                this.initialConfig = JSON.parse(JSON.stringify(CONFIG));
                this.updateTabIndicators();
            } else {
                const msg = this.currentLanguage === 'ru' ? 'Ошибка сохранения!' : 'Save failed!';
                this.showNotification(msg, 'error');
            }
        }

        setApplyLabel(button, ru, en) {
            const mark = document.createElement('span');
            mark.textContent = '✓';
            const text = document.createElement('span');
            text.textContent = this.currentLanguage === 'ru' ? ru : en;
            button.replaceChildren(mark, text);
        }

        // Exports what the window currently shows, including unsaved changes.
        // Language is personal, so it is neither exported nor imported.
        exportSettings() {
            const { language, ...settings } = this.workingConfig;
            const json = JSON.stringify({ app: 'OYO', version: VERSION, settings }, null, 2);
            const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = url;
            link.download = 'oyo-settings.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        }

        chooseImportFile() {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json';
            input.addEventListener('change', async () => {
                const file = input.files && input.files[0];
                if (file) this.importSettings(await file.text());
            });
            input.click();
        }

        // Imported settings land in the window as unsaved changes: the user
        // sees what is about to change and confirms it with "Apply".
        importSettings(text) {
            if (!this.modal) return false;
            const ru = this.currentLanguage === 'ru';

            let settings = null;
            try {
                const data = JSON.parse(text);
                if (data && data.app === 'OYO') settings = data.settings;
            } catch (e) {}

            if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
                this.showNotification(ru ? 'Это не файл настроек OYO' : 'Not an OYO settings file', 'error');
                return false;
            }

            this.workingConfig = sanitizeConfig(
                { ...settings, language: this.currentLanguage },
                { ...DEFAULT_CONFIG, language: this.currentLanguage }
            );
            this.updateCSSVariables(this.workingConfig.accentColor);
            this.updateTabContent(this.modal.querySelector('.ytoo-tab-content'), this.activeTab);
            this.showNotification(ru ? 'Настройки загружены. Нажмите «Применить»' : 'Settings loaded. Press "Apply"');
            return true;
        }

        handleResetClick() {
            const currentAccent = this.workingConfig.accentColor;
            const confirmMsg = this.currentLanguage === 'ru'
                ? 'Сбросить все настройки на значения по умолчанию? Цвет интерфейса останется текущим. Страница будет перезагружена.'
                : 'Reset all settings to defaults? Interface color will remain as is. Page will reload.';
            if (confirm(confirmMsg)) {
                this.workingConfig = { ...DEFAULT_CONFIG };
                this.workingConfig.accentColor = currentAccent;
                this.workingConfig.language = this.currentLanguage;
                Object.assign(CONFIG, this.workingConfig);
                saveConfig(CONFIG);
                setTimeout(() => location.reload(), 500);
            }
        }

        animateApplyButton(button) {
            const originalContent = [...button.childNodes];
            const originalBackground = button.style.background;

            const gradientStart = getComputedStyle(document.documentElement).getPropertyValue('--ytoo-gradient-start').trim() || '#007BA7';
            const gradientEnd = getComputedStyle(document.documentElement).getPropertyValue('--ytoo-gradient-end').trim() || '#005A7A';

            button.disabled = true;
            button.style.transform = 'scale(0.95)';
            button.style.background = `linear-gradient(135deg, ${gradientStart}, ${gradientEnd})`;
            this.setApplyLabel(button, 'Сохраняем...', 'Saving...');

            setTimeout(() => {
                button.style.transform = 'scale(1)';
                button.style.background = `linear-gradient(135deg, ${gradientStart}, ${gradientEnd})`;
                this.setApplyLabel(button, 'Сохранено!', 'Saved!');

                setTimeout(() => {
                    if (button && button.parentNode) {
                        button.disabled = false;
                        button.style.transform = 'translateY(0)';
                        button.style.background = originalBackground;
                        button.replaceChildren(...originalContent);
                    }
                }, 1000);
            }, 300);
        }

        showNotification(message, type = 'success') {
            const oldNotification = document.querySelector('.ytoo-notification');
            if (oldNotification) oldNotification.remove();

            const notification = document.createElement('div');
            notification.className = `ytoo-notification ${type === 'error' ? 'error' : ''}`;
            notification.textContent = message;
            document.body.appendChild(notification);

            requestAnimationFrame(() => {
                notification.style.transform = 'translateX(0)';
            });

            setTimeout(() => {
                if (notification.parentNode) {
                    notification.style.transform = 'translateX(120%)';
                    setTimeout(() => {
                        if (notification.parentNode) {
                            notification.parentNode.removeChild(notification);
                        }
                    }, 300);
                }
            }, 2000);
        }

        initialize() {
            this.injectStyles();
            this.updateCSSVariables(CONFIG.accentColor);

            if (CONFIG.showSettingsButton) {
                this.createSettingsButton();
            }

            this.menuCommandId = null;
            try {
                const menuText = this.currentLanguage === 'ru'
                    ? '⚙ Открыть настройки OYO'
                    : '⚙ Open OYO Settings';
                this.menuCommandId = GM_registerMenuCommand(menuText, () => this.open());
            } catch (e) {}

            this.setupFullscreenHandlers();
        }

        setupFullscreenHandlers() {
            const checkFullscreen = () => {
                const isFullscreen = !!(
                    document.fullscreenElement ||
                    document.webkitFullscreenElement ||
                    document.mozFullScreenElement ||
                    document.msFullscreenElement ||
                    document.querySelector('.html5-video-player[fullscreen]') ||
                    document.querySelector('.html5-video-player.ytp-fullscreen')
                );

                if (this.isFullscreen !== isFullscreen) {
                    this.isFullscreen = isFullscreen;
                    this.updateButtonVisibility();
                }
            };

            ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach(event => {
                document.addEventListener(event, checkFullscreen);
            });

            document.addEventListener('yt-fullscreen-change', (e) => {
                this.isFullscreen = e.detail && e.detail.isFullscreen;
                this.updateButtonVisibility();
            });

            setTimeout(checkFullscreen, 100);
        }

        updateButtonVisibility() {
            if (this.settingsButton) {
                this.settingsButton.style.display = this.isFullscreen ? 'none' : 'flex';
            }
        }

        createSettingsButton() {
            if (document.getElementById('yt-optimizer-settings-btn')) {
                this.settingsButton = document.getElementById('yt-optimizer-settings-btn');
                return;
            }

            this.settingsButton = document.createElement('button');
            this.settingsButton.id = 'yt-optimizer-settings-btn';
            this.settingsButton.className = 'ytoo-settings-button';
            const tooltipText = this.currentLanguage === 'ru' ? 'Открыть настройки OYO' : 'Open OYO Settings';
            const icon = document.createElement('span');
            icon.className = 'ytoo-settings-icon';
            icon.textContent = '⚡';
            const tooltip = document.createElement('span');
            tooltip.className = 'tooltip';
            tooltip.textContent = tooltipText;
            this.settingsButton.append(icon, tooltip);
            this.settingsButton.setAttribute('aria-label', tooltipText);
            this.settingsButton.setAttribute('type', 'button');

            this.settingsButton.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.open();
            });

            this.settingsButton.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                return false;
            });

            setTimeout(() => {
                this.settingsButton.style.opacity = '0';
                document.body.appendChild(this.settingsButton);
                requestAnimationFrame(() => {
                    this.settingsButton.style.transition = 'opacity 0.5s ease';
                    this.settingsButton.style.opacity = '1';
                });
            }, 1000);
        }

        createModalContent() {
            const container = document.createElement('div');
            container.className = 'ytoo-modal-content';

            const header = this.createHeader();
            container.appendChild(header);

            const searchBox = document.createElement('div');
            searchBox.className = 'ytoo-search-box';
            const searchInput = document.createElement('input');
            searchInput.type = 'text';
            searchInput.placeholder = this.currentLanguage === 'ru' ? 'Поиск...' : 'Search...';
            searchBox.appendChild(searchInput);
            container.appendChild(searchBox);

            const tabsContainer = document.createElement('div');
            tabsContainer.className = 'ytoo-tabs-container';

            const tabsHeader = document.createElement('div');
            tabsHeader.className = 'ytoo-tabs-header';

            const categories = this.getCategories();
            const categoryNames = Object.keys(categories);
            const categoryIds = CATEGORY_IDS;

            categoryNames.forEach((cat, index) => {
                const btn = document.createElement('button');
                btn.className = `ytoo-tab-button ${cat === this.activeTab ? 'active' : ''}`;
                btn.textContent = cat;
                btn.dataset.category = cat;
                btn.dataset.categoryId = categoryIds[index];
                tabsHeader.appendChild(btn);
            });

            const tabsContent = document.createElement('div');
            tabsContent.className = 'ytoo-tab-content';

            tabsContainer.appendChild(tabsHeader);
            tabsContainer.appendChild(tabsContent);
            container.appendChild(tabsContainer);

            this.updateTabContent(tabsContent, this.activeTab);

            const actionsDiv = this.createActionButtons();
            container.appendChild(actionsDiv);

            return container;
        }

        createHeader() {
            const header = document.createElement('div');
            header.className = 'ytoo-header';

            const titleContainer = document.createElement('div');
            titleContainer.className = 'ytoo-title-container';

            const title = document.createElement('h2');
            title.className = 'ytoo-title';

            const iconSpan = document.createElement('span');
            iconSpan.className = 'ytoo-title-icon';
            iconSpan.textContent = '⚡';

            const titleText = document.createTextNode(' Open YouTube Optimizer');
            title.appendChild(iconSpan);
            title.appendChild(titleText);

            const version = document.createElement('p');
            version.className = 'ytoo-version';
            version.textContent = `${this.currentLanguage === 'ru' ? 'Версия' : 'Version'} ${VERSION}`;

            titleContainer.appendChild(title);
            titleContainer.appendChild(version);

            const headerButtons = document.createElement('div');
            headerButtons.className = 'ytoo-header-buttons';

            const langSwitch = document.createElement('button');
            langSwitch.className = 'ytoo-lang-switch';
            langSwitch.textContent = this.currentLanguage === 'ru' ? 'RU' : 'EN';

            const closeBtn = document.createElement('button');
            closeBtn.className = 'ytoo-close-btn';
            closeBtn.textContent = '×';
            closeBtn.title = this.currentLanguage === 'ru' ? 'Закрыть' : 'Close';

            headerButtons.appendChild(langSwitch);
            headerButtons.appendChild(closeBtn);

            header.appendChild(titleContainer);
            header.appendChild(headerButtons);

            return header;
        }

        createActionButtons() {
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'ytoo-actions';

            const applyBtn = document.createElement('button');
            applyBtn.id = 'yt-optimizer-apply';
            applyBtn.className = 'ytoo-apply-btn';
            applyBtn.setAttribute('type', 'button');
            this.setApplyLabel(applyBtn, 'Применить', 'Apply');

            const resetBtn = document.createElement('button');
            resetBtn.id = 'yt-optimizer-reset';
            resetBtn.className = 'ytoo-reset-btn';
            resetBtn.setAttribute('type', 'button');
            resetBtn.textContent = this.currentLanguage === 'ru' ? 'Сбросить' : 'Reset';

            const exportBtn = document.createElement('button');
            exportBtn.id = 'yt-optimizer-export';
            exportBtn.className = 'ytoo-reset-btn';
            exportBtn.setAttribute('type', 'button');
            exportBtn.textContent = this.currentLanguage === 'ru' ? 'Экспорт' : 'Export';

            const importBtn = document.createElement('button');
            importBtn.id = 'yt-optimizer-import';
            importBtn.className = 'ytoo-reset-btn';
            importBtn.setAttribute('type', 'button');
            importBtn.textContent = this.currentLanguage === 'ru' ? 'Импорт' : 'Import';

            actionsDiv.append(applyBtn, exportBtn, importBtn, resetBtn);

            return actionsDiv;
        }

        createSettingElement(setting) {
            const container = document.createElement('div');
            container.className = 'ytoo-setting-container';

            if (setting.disabled) {
                container.classList.add('disabled');
            }

            if (setting.type === 'select') {
                const label = document.createElement('label');
                label.className = 'ytoo-setting-label';
                label.textContent = setting.label;
                label.htmlFor = `setting-${setting.key}`;

                const select = document.createElement('select');
                select.id = `setting-${setting.key}`;
                select.className = 'ytoo-select';
                select.disabled = setting.disabled;

                setting.options.forEach(opt => {
                    const option = document.createElement('option');
                    option.value = opt.value;
                    option.textContent = opt.label;
                    if (this.workingConfig[setting.key] === opt.value) {
                        option.selected = true;
                    }
                    select.appendChild(option);
                });

                container.appendChild(label);
                container.appendChild(select);

                if (setting.description) {
                    const description = document.createElement('div');
                    description.className = 'ytoo-setting-description';
                    description.textContent = setting.description;
                    container.appendChild(description);
                }

                const warningSpan = document.createElement('span');
                warningSpan.className = 'ytoo-warning';
                warningSpan.textContent = '!';
                container.appendChild(warningSpan);
            } else {
                const isChecked = this.workingConfig[setting.key];
                if (isChecked) {
                    container.classList.add('checked');
                }

                const row = document.createElement('div');
                row.className = 'ytoo-setting-row';

                const checkboxContainer = document.createElement('div');
                checkboxContainer.className = 'ytoo-checkbox-container';

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.id = `setting-${setting.key}`;
                checkbox.className = 'ytoo-checkbox';
                checkbox.checked = isChecked;

                checkboxContainer.appendChild(checkbox);

                const contentContainer = document.createElement('div');
                contentContainer.className = 'ytoo-content-container';

                const label = document.createElement('label');
                label.className = 'ytoo-setting-label';
                label.htmlFor = `setting-${setting.key}`;
                label.textContent = setting.label;

                contentContainer.appendChild(label);

                if (setting.description) {
                    const description = document.createElement('div');
                    description.className = 'ytoo-setting-description';
                    description.textContent = setting.description;
                    contentContainer.appendChild(description);
                }

                const statusContainer = document.createElement('div');
                statusContainer.className = 'ytoo-status-container';

                const statusDot = document.createElement('span');
                statusDot.className = `ytoo-status-dot ${isChecked ? 'checked' : ''}`;

                const statusText = document.createElement('span');
                statusText.className = `ytoo-status-text ${isChecked ? 'checked' : ''}`;
                statusText.textContent = this.currentLanguage === 'ru'
                    ? (isChecked ? 'ВКЛ' : 'ВЫКЛ')
                    : (isChecked ? 'ON' : 'OFF');

                statusContainer.appendChild(statusDot);
                statusContainer.appendChild(statusText);

                row.appendChild(checkboxContainer);
                row.appendChild(contentContainer);
                row.appendChild(statusContainer);

                container.appendChild(row);

                const warningSpan = document.createElement('span');
                warningSpan.className = 'ytoo-warning';
                warningSpan.textContent = '!';
                container.appendChild(warningSpan);
            }
            return container;
        }
    }

    // ============================================================================
    // INITIALIZATION
    // ============================================================================
    function runFeature(feature) {
        try {
            feature();
        } catch (e) {
            console.warn(`[OYO] ${feature.name} failed:`, e);
        }
    }

    // Must run before YouTube's own scripts and before the first paint.
    [
        redirectShorts,
        applyCodecRestrictions,
        injectAdvancedCSS,
        disableAnimations,
        cleanNotificationTitles,
        cleanUrlParameters,
        pauseOnLoad,
        disableAutoplay,
        limitVideoQuality
    ].forEach(runFeature);

    if (IS_TOP_FRAME) {
        onDomReady(() => runFeature(function settingsUI() {
            new SettingsUI();
        }));
    }
})();
