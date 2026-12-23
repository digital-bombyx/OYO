# ⚡ Performance

### disableAnimations:
🎬 Disables most UI animations and transitions across the YouTube interface  
⚡ Forces instant scrolling by removing `scroll-behavior: smooth`  
🧱 Injects a single persistent `<style>` block instead of patching elements one by one  
🛡️ Keeps the video player stable by explicitly restoring its default animation/transition behavior  
🖱️ Preserves minimal visual feedback on buttons (opacity only) for usability

🔧 How it works:
- Defines a CSS rule set that:
    - Globally disables `animation` and `transition` inside main YouTube app containers
    - Forces `scroll-behavior: auto` to remove smooth scrolling overhead
    - Excludes the video player and related elements to avoid playback glitches
    - Re-enables a tiny opacity transition for buttons to keep UI feeling responsive
- On init:
    - Creates (or reuses) a `<style>` tag with id `yt-optimizer-animations`
    - Injects the CSS only if it changed (avoids unnecessary DOM writes)
    
🚀 Result:
- Instant UI responses (no animation queues)
- Less layout/paint/composite work for the browser
- Smoother scrolling on heavy pages
- Fewer frame drops on low-end or overloaded systems
- Overall snappier and more predictable UI behavior

# 🎨 Appearance & Layout

### simplifyUI:
🧹 Hides non-essential YouTube UI panels and visual clutter  
🧱 Removes sidebars, related videos, mini-guide, engagement panels, and promo blocks  
🎯 Focuses the layout on the video and core content  
🖌️ Applies small CSS tweaks to clean up spacing and borders  
🙈 Removes minor visual noise (placeholders, icons, region badges, etc.)

🔧 How it works:
- When `CONFIG.simplifyUI` is enabled:
    - Injects CSS rules that `display: none` a large set of UI elements, including:
        - Related videos and secondary columns
        - Mini-guide and header buttons
        - Engagement / chapters panels
        - Comment teaser and info card headers/actions
        - Voice search button, social links, country code, promo images
    - Applies additional style tweaks:
        - Removes top border from the description info cards section
        - Adjusts bottom padding for the watch metadata block
        - Hides search input placeholder text to reduce visual noise
- All changes are done via CSS rules, without touching YouTube’s JS logic

🚀 Result:
- Much cleaner and more focused watch page
- Fewer distractions around the video
- Less DOM complexity on screen
- Slightly less layout/paint work for the browser
- A more “minimal mode” YouTube experience

### disableBlurEffects:
🧊 Disables frosted-glass / blur effects across YouTube UI surfaces  
⚡ Replaces `backdrop-filter` with a solid background color  
🧱 Targets top bars, pivot bars, filter bars, and app background layers  
🖌️ Forces consistent flat backgrounds using YouTube’s base theme color  
🧠 Avoids expensive blur and backdrop compositing operations

🔧 How it works:
- When `CONFIG.disableBlurEffects` is enabled:
    - Injects CSS rules for elements using the `frosted-glass` style and main background layers
    - Overrides:
        - `backdrop-filter`
        - `-webkit-backdrop-filter`  
            → sets them to `none`
    - Replaces translucent/blurred backgrounds with:
        - `background: var(--yt-spec-base-background)`
- All changes are done purely via CSS, no JS hooks involved

🚀 Result:
- Less GPU and compositor workload
- Fewer expensive blur passes and repaints
- More stable frame times during scrolling and UI transitions
- Lower power usage on laptops and mobile devices
- Cleaner, flatter, and more predictable UI rendering

### disableShadows:
🌫️ Disables box-shadows and text-shadows across the YouTube UI  
⚡ Removes expensive shadow rendering from all elements inside `ytd-app`  
🧱 Forces a fully flat UI style via a single global CSS rule  
🧠 Reduces GPU/compositor and paint workload caused by shadow effects

🔧 How it works:
- When `CONFIG.disableShadows` is enabled:
    - Injects one global CSS rule:
        - `ytd-app * { box-shadow: none !important; text-shadow: none !important; }`
    - This overrides any existing shadow styles in the YouTube interface
- No DOM manipulation or JS hooks — pure CSS override

🚀 Result:
- Less GPU and paint overhead
- Fewer expensive visual effects per frame
- More stable FPS during scrolling and transitions
- Slightly lower power consumption
- Cleaner, flatter, and more performance-oriented UI look

### disableNotifications:
🔕 Hides the notifications button and the unread counter in the tab title

🔧 How it works:
- Hides `ytd-notification-topbar-button-renderer` with CSS
- Wraps the `Document.prototype.title` setter and strips a leading `(N)` or `(N+)`

# 🚫 Content Blocking

### removeAds:
🚫 Hides ad blocks on pages: masthead ads, in-feed ads, ad slots, ad panels, player overlay banners

🔧 How it works:
- CSS only, requests are not blocked
- Ads inside videos are not blocked. `.ytp-ad-module` and `.video-ads` must stay visible: the player puts the Skip button there
- Shorts and promo blocks are not touched, they have their own options

### removeShorts:
🚫 Hides Shorts in feeds, search, channel pages and the sidebar

🔧 How it works:
- CSS only. Shelves are matched by `[is-shorts]` or by `ytm-shorts-lockup-view-model` inside them
- Regular cards are hidden as a whole when they link to `/shorts/`, so no empty cells are left
- Sidebar entries have no attributes of their own and are matched by the link inside, using `:has()`

### redirectShorts:
🔀 Opens Shorts in the regular player

🔧 How it works:
- Replaces `/shorts/ID` with `/watch?v=ID` at `document-start` and on `yt-navigate-start` / `yt-navigate-finish`
- Uses `location.replace`, so the Back button does not return to the Shorts page

### removeComments: 
💬 Completely removes the comments section from YouTube watch pages  
🧹 Hides the main comments container, threads, and teaser blocks  
🧱 Eliminates comment-related DOM sections from rendering and layout  
🖌️ Implemented purely via CSS hiding rules (no JS logic changes)

🔧 How it works:
- When `CONFIG.removeComments` is enabled:
    - Injects CSS rules that hide:
        - `#comments` container on the watch page
        - `ytd-comments` root component
        - Individual `ytd-comment-thread-renderer` blocks
        - The comment teaser section
- Uses only `display: none`-style hiding via the shared `hide()` helper
- Does not interfere with YouTube’s internal comment loading logic — just removes it from view

🚀 Result:
- No comments visible under videos
- Cleaner and more compact watch pages
- Less distraction and less time spent doom-scrolling replies
- Slightly reduced DOM complexity on screen
- A more focused, content-only viewing experience

### removeLiveChat: 
💬 Removes live chat from YouTube live streams and premieres  
🧹 Hides the live chat frame, containers, and embedded iframe  
🧱 Eliminates chat-related UI from the watch page layout  
🖌️ Implemented purely via CSS hiding rules

🔧 How it works:
- When `CONFIG.removeLiveChat` is enabled:
    - Injects CSS rules that hide:
        - `ytd-live-chat-frame`
        - `#chat`
        - `#live-chat-iframe`
- This removes both the visible chat panel and the embedded chat iframe from the layout
- No changes to YouTube’s streaming logic — only UI visibility is affected

🚀 Result:
- No live chat panel during streams or premieres
- More space for the video and main content
- Fewer distractions during live viewing
- Slightly less DOM and iframe overhead
- A cleaner, more focused live stream layout

### removePromo:
🎁 Hides Premium, YouTube Music, YouTube Kids, Labs, Courses and Podcasts links, the sidebar footer, merch shelves and promo banners

🔧 How it works:
- CSS only. Sidebar entries are matched by the link inside, using `:has()`, mostly by address, so it does not depend on the interface language

# 🎬 Player

### disableAutoplay:
⏹️ Turns off autoplay of the next video and of channel trailers

🔧 How it works:
- After each navigation checks the player's autoplay toggle every 500 ms, 20 times once the toggle exists, and switches it off
- If you switch autoplay back on yourself, the script leaves it alone until the next video
- Channel trailers are paused from a capturing `play` listener
- No document-wide `MutationObserver`

### pauseOnLoad:
⏸️ Keeps a newly opened video paused

🔧 How it works:
- For 15 seconds after a new video opens, `play` / `playing` events of the main player are answered with `pause()`
- A real click on the player, Space, K or a media key lifts the protection. Synthetic events are ignored

### limitVideoQuality, minQuality, maxQuality:
🎚️ Keeps the quality within the chosen range without giving up Auto

🔧 How it works:
- `setPlaybackQualityRange(min, max)` makes the player pin the top of the range, so it is not called up front
- The script listens to `onPlaybackQualityChange` and steps in only when the quality leaves the range. It then picks the allowed level that fits the player size
- If a video has no quality within the range, the closest one is used
- Out-of-range items in the quality menu are disabled. The observer for this watches only the settings menu

### disablePlayerGradients: 
🎨 Removes the top and bottom gradient overlays from the YouTube video player  
🧹 Eliminates visual fade effects that can obscure video edges  
⚡ Reduces unnecessary CSS rendering and repaint work  
🖌️ Implemented purely via CSS overrides

🔧 How it works:
- When `CONFIG.disablePlayerGradients` is enabled:
    - Injects CSS rules to hide the player gradient elements:
        - `.ytp-gradient-top`
        - `.ytp-gradient-bottom`
    - Sets `height: 0 !important` and `padding: 0 !important` to fully collapse the gradient bars
- No JavaScript hooks or modifications to player logic

🚀 Result:
- Cleaner, unobstructed view of the video
- Less visual distraction from gradient overlays
- Slightly improved rendering performance
- Full-width visibility of the video content

### disablePlayerWatermarkAndAnnotations: 
💧 Removes YouTube player watermarks, annotations, and branding overlays  
🧹 Hides visual distractions such as channel logos, clickable annotations, and interactive video elements  
🖌️ Implemented purely via CSS hiding rules

🔧 How it works:
- When `CONFIG.disablePlayerWatermarkAndAnnotations` is enabled:
    - Injects CSS rules to hide:
        - `.ytp-watermark` — YouTube branding watermark
        - `.annotation`, `.iv-branding`, `.video-annotations` — in-video annotations and overlays
- No changes to player logic or video playback

🚀 Result:
- Cleaner, unobstructed video display
- Removes distractions caused by annotations and branding
- Slightly improved performance by reducing overlay rendering
- More focused viewing experience

### removeInfoAndPlayerCards: 
📝 Removes in-video info cards, end-screen elements, and teaser cards  
🧹 Hides video description info cards, clickable end cards, and card teasers  
🖌️ Implemented purely via CSS hiding rules

🔧 How it works:
- When `CONFIG.removeInfoAndPlayerCards` is enabled:
    - Injects CSS rules to hide:
        - `ytd-video-description-infocards-section-renderer` — description-linked info cards
        - `.ytp-ce-element` — end-screen elements
        - `.ytp-cards-teaser` — teaser overlays for upcoming cards
- No changes to video playback or YouTube’s internal card logic

🚀 Result:
- Cleaner video playback with no distracting cards
- Less visual clutter on the player and under the video
- Fewer accidental clicks on info or teaser overlays
- More focused viewing experience

### removeEndScreen: 
🏁 Removes YouTube video end screens and suggested video overlays  
🧹 Hides all end-screen elements that appear when a video finishes  
🖌️ Implemented purely via CSS hiding rules

🔧 How it works:
- When `CONFIG.removeEndScreen` is enabled:
    - Injects CSS rules to hide:
        - `.html5-endscreen` — container for end-screen content
        - `.ytp-endscreen-content` — the actual video suggestions and overlays
        - `.ytp-fullscreen-grid` after the video ends
- No changes to video playback logic — only UI visibility is affected

🚀 Result:
- No suggested video pop-ups after a video ends
- Cleaner viewing experience with uninterrupted focus
- Fewer distractions and accidental clicks on recommended content
- More control over what appears at the end of videos

# ⚙️ Internals

- Styles are injected at `document-start`, before the first paint
- Every feature is initialized once and listens to YouTube's navigation events itself, so listeners do not pile up between videos
- In iframes (embedded players, live chat) features work, but the settings button is not shown
- The interface is built without `innerHTML`, so no Trusted Types policy is created on the page
- Stored and imported settings go through `sanitizeConfig()`: unknown keys and invalid values are dropped
- The script name must not contain the version: script managers identify a script by `@name` + `@namespace`
