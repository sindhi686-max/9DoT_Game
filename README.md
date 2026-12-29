# 9Dot — Launch & Direct App Package

This folder contains everything needed to launch **9Dot** on Netlify (`https://9dotsindhi.netlify.app/`) and install it as a direct app (PWA).

## Files Included
- `index.html` — Main entry page with PWA manifest and Sindh Ajrak backdrop
- `styles.css` — Responsive styling, themes, and layer ordering
- `app.js` — Game logic, AI bot, skins, audio, local profile/save codes, chat, and Service Worker registration
- `manifest.json` — Web App Manifest for Android/Desktop direct app install
- `sw.js` — Service Worker for offline caching
- `icon-192.svg`, `icon-512.svg` — App icons

## Launch on Netlify
1. Open your **9dotsindhi** site in Netlify.
2. Go to **Deploys** and drag-and-drop all files inside `9dot-package/` (or commit them to your linked GitHub repository).
3. Open `https://9dotsindhi.netlify.app/` in an incognito/private tab.

## Turn Into a Direct App
- **Android / Desktop (PWA):** Open the live URL in Chrome and tap **Install app** / **Add to Home Screen**.
- **Android APK (TWA / Capacitor):** Wrap the live URL using PWABuilder (`https://www.pwabuilder.com/`) or Capacitor to export an `.aab`/`.apk`.
