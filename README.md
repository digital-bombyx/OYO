# ⚡ Open YouTube Optimizer
### Fast. Clean. Under Your Control.
> **Lightning-fast YouTube experience without distractions**  
> A powerful userscript that removes bloat, optimizes performance, and gives you full control over your YouTube interface.

![Version](https://img.shields.io/badge/Version-3.2.0-blue) ![License](https://img.shields.io/badge/License-MIT-green) ![Chromium](https://img.shields.io/badge/Chromium-Compatible-success) ![Firefox](https://img.shields.io/badge/Firefox-Compatible-success)

---
## 🎯 Why This Exists
Modern YouTube is overloaded: heavy animations, unnecessary UI blocks, endless recommendations, visual effects, codec-heavy streams and background scripts that eat CPU and RAM. The original idea of *“just watching videos”* is buried under noise.

**Open YouTube Optimizer** gives you codec control, FPS limiting, a quality range, a cleaner interface and settings you can move between browsers.

Focus remains the same:
- ⚡ Maximum performance on any device
- 🧹 Clean, distraction-free interface
- 🎛️ Total control over playback and behavior

---
## 🚀 Key Features

### ⚡ Performance Optimization
- Disable CSS animations and transitions
- **Block non-H.264 codecs (VP8/VP9/AV1)** — force H.264, which most hardware can decode. Quality is limited to 1080p (blockNonH264)
- **Limit FPS to 30** — block high-framerate streams, great for low-power devices & laptops. 60 FPS videos may lose their highest qualities (limitFps30)

### 🧹 Interface Cleanup
- Remove unnecessary UI blocks
- Remove blur and heavy visual effects
- Hide notification badges and visual noise
- **Switchable color themes** (red / blue) with live preview
- Smaller, more compact settings window for better usability
- **Search across all settings** — quickly find any option
- **Unsaved changes indicators** — yellow dot on tabs + “!” next to modified options
- Warning when trying to close settings with unsaved changes
- Tooltips for language switcher, indicators and key elements
- Clicking tab name now also toggles the checkbox (more convenient)

### 🚫 Content Filtering
- Remove Shorts from feeds, search and the sidebar
- **Open Shorts in the regular player**
- Hide ad blocks on pages. Ads inside videos are not blocked, use [uBlock Origin](https://github.com/gorhill/uBlock) for that
- Hide comments section by default
- Hide live chat overlays on streams
- Remove YouTube promo elements

### 🎬 Player Control
- **More reliable autoplay disable**
- **Set minimum and maximum quality** — Auto keeps working within your range, menu items outside it become disabled
- Remove gradients and visual overlays
- Disable cards, annotations, and end screens
- Hide player watermarks and branding overlays
- **Pause video on page load** — video stays paused until you click the player or press Space / K (pauseOnLoad)

### 🌍 Interface & Localization
- **In-interface language switching** (EN / RU) — change language directly in settings panel without reload
- The language is picked from your browser on first run
- **Export and import settings** as a file

---
## 🆕 What's New in 3.2.0
- Quality limit no longer forces the maximum quality: Auto works within your range
- Hiding ad blocks no longer hides the Skip button or Shorts
- Shorts and promo links in the sidebar are hidden again
- Event handlers no longer pile up when you move between videos
- The ⚡ button no longer appears inside embedded players
- New: open Shorts in the regular player, export and import settings
- Removed options that had no measurable effect: timers, lazy loading, memory leak fix, thumbnails. Trending is gone from YouTube itself

---
## 📊 Measurements
| | Without the script | OYO 3.2.0 |
|---|---|---|
| Browser CPU while playing a 60 FPS video in 720p, % of one core | 16% | 13% |
| Layout and style work on a video page, about 26 s from opening | 330 ms | 230 ms |

- **CPU:** H.264 and 30 FPS options on, median of 8 runs without the script and 9 with it, 20 seconds each
- **Layout:** codec, FPS, animation, blur, shadow, ad, Shorts, promo, comments and simplified interface options on, average of 3 runs each
- **Conditions:** Edge 159 (headless), Ryzen 5 6600H, Windows 11, not signed in, December 2026

Memory use did not change. Results depend on your hardware, video and options.

---
## 📸 Screenshots

<table>
  <tr>
    <td width="25%"><img src="https://raw.githubusercontent.com/digital-bombyx/OYO/main/imgs/EN_3.0.png" alt="EN"></td>
    <td width="25%"><img src="https://raw.githubusercontent.com/digital-bombyx/OYO/main/imgs/RU_3.0.png" alt="RU"></td>
  </tr>
  <tr>
    <td width="25%" align="center">UI Screenshot (EN)</td>
    <td width="25%" align="center">UI Screenshot (RU)</td>
  </tr>
</table>

---
## 🖥️ Browser Support
- ✅ Chromium-based browsers (Chrome, Edge, Brave, Vivaldi, Opera)
- ✅ Firefox
- ⚠️ Safari (not tested, may require additional configuration)

---
## 🛠️ Installation
### 1. Install a userscript manager
- [Violentmonkey](https://violentmonkey.github.io/) (Recommended)
- [Greasemonkey](https://www.greasespot.net/)
- [Tampermonkey](https://www.tampermonkey.net/)

### 2. Install the script
**Method 1 (Recommended):**
- Open **[OYO.user.js](https://raw.githubusercontent.com/digital-bombyx/OYO/main/OYO.user.js)**
- Your script manager will offer to install it, confirm
- Updates will arrive automatically

**Method 2 (Manual):**
- Copy the entire script code
- Open your userscript manager
- Create new script
- Paste and save

The script activates automatically on youtube.com.

> **Updating from 3.1.1 or older:** the version is no longer part of the script name, so 3.2.0 installs as a separate script. Delete the old one and set your options again. This is needed only once.

---
## 🎮 How to Use
1. Open YouTube
2. Click the **⚡ floating button** in the bottom-right corner
3. Configure options in the settings panel (use search, switch language/theme, set quality/FPS/codec rules…)
4. Click **Apply**, the page will reload
5. Enjoy lightning-fast, clean and controlled YouTube

P.S. Settings also available via userscript manager menu (Tampermonkey/Violentmonkey icon).

---
## 🤝 Contributing
Contributions are welcome!  
- 🐛 Report bugs via GitHub Issues
- 💡 Suggest features or improvements
- 🔧 Open pull requests
- 🧪 Test on different devices/browsers

If YouTube updates break something — please report with details.

---
## 🙏 Acknowledgments
- Special thanks to: [**Diforz**](https://github.com/Diforz), [**RetroMac11 (Joey JTS)**](https://greasyfork.org/en/scripts/503468-youtube-web-tweaks-advanced-edition), [**CY Fung**](https://greasyfork.org/ru/scripts/431573-youtube-cpu-tamer-by-animationframe), **DeepSeek** 🐳, **ChatGPT** 🤖 & **Claude** 🧡

---
**💬 "*Enjoy a faster, cleaner YouTube experience!*"**
