# 📦 Vault — Your Personal Offline File Manager

A beautiful, offline-first PWA (Progressive Web App) to organise your images, documents, audio, and video. Installable on mobile and desktop from a browser — no app store needed.

---

## ✨ Features
- 🖼️ Upload images, PDFs, Word docs, audio, video
- 🗂️ Collections (with sub-collections)
- 🔍 Instant search with type filters
- 🧬 Meta Extract — file metadata details
- 🔒 Optional app password
- 🌑 Dark purple UI with smooth animations
- 📴 Works 100% offline after first load
- 📱 Installable on any Android/iPhone/PC

---

## 🚀 How to Deploy (Step by Step)

### Step 1: Get a GitHub Account
Go to [github.com](https://github.com) and sign up (free).

### Step 2: Create a New Repository
1. Click the **+** icon (top right) → **New repository**
2. Name it: `vault` (or anything you like)
3. Set it to **Public**
4. Click **Create repository**

### Step 3: Upload Your Files
You have two options:

**Option A — Drag & Drop (easiest):**
1. On your new repo page, click **"uploading an existing file"**
2. Drag ALL the files/folders from this project into the browser window
3. Important: make sure the folder structure is correct:
   ```
   index.html
   manifest.json
   sw.js
   css/style.css
   js/db.js
   js/app.js
   icons/icon-192.png
   icons/icon-512.png
   .github/workflows/deploy.yml
   ```
4. Click **Commit changes**

**Option B — GitHub Desktop (recommended for beginners):**
1. Download [GitHub Desktop](https://desktop.github.com)
2. Clone your new repo to your computer
3. Copy all these project files into that folder
4. In GitHub Desktop: write a commit message → click **Commit** → **Push**

### Step 4: Enable GitHub Pages
1. Go to your repository on GitHub
2. Click **Settings** (tab at the top)
3. Scroll down to **Pages** (left sidebar)
4. Under **Source**, select **GitHub Actions**
5. Click Save

### Step 5: Wait for Deployment
1. Click the **Actions** tab on your repo
2. You'll see a workflow running — wait for the ✅ green checkmark (1-2 minutes)
3. Go back to **Settings → Pages**
4. Your app URL will be shown: `https://YOUR-USERNAME.github.io/vault/`

---

## 📱 Install on Mobile

### Android:
1. Open Chrome on your phone
2. Go to your app URL
3. Tap the **⋮ menu** → **"Add to Home Screen"** (or a banner may appear)
4. Tap **Add** — it installs like a real app!

### iPhone (iOS):
1. Open Safari on your iPhone
2. Go to your app URL
3. Tap the **Share button** (box with arrow)
4. Scroll down → tap **"Add to Home Screen"**
5. Tap **Add**

### Computer:
1. Open Chrome and go to your app URL
2. Look for the **install icon** (⊕) in the address bar
3. Click it and confirm — it opens as a standalone app!

---

## 🔧 Folder Structure
```
vault/
├── index.html          ← Main app file
├── manifest.json       ← PWA configuration
├── sw.js               ← Service Worker (offline support)
├── css/
│   └── style.css       ← All styles
├── js/
│   ├── db.js           ← Database (IndexedDB)
│   └── app.js          ← All app logic
├── icons/
│   ├── icon-192.png    ← App icon (small)
│   └── icon-512.png    ← App icon (large)
└── .github/
    └── workflows/
        └── deploy.yml  ← Auto-deploy to GitHub Pages
```

---

## 💾 How Data is Stored
All files are stored **on your device** using IndexedDB — a browser database. Nothing is uploaded to any server. Your files stay private and work offline.

> ⚠️ Note: Files are stored in your browser's storage. Clearing browser data or "site data" will delete them. For important files, keep backups.

---

## 🆘 Troubleshooting
- **App not installing?** Make sure you're using Chrome (Android) or Safari (iPhone)
- **Offline not working?** Visit the app once with internet, then it works offline
- **Files disappeared?** Browser storage may have been cleared. Check browser settings → don't clear site data for your vault URL
- **GitHub Pages not working?** Make sure the repo is Public and GitHub Actions is enabled

---

Built with ❤️ — No frameworks, no build tools, pure HTML/CSS/JS
