# 🚫 BLOCK ME: Commit to Focus  
A Chrome Extension for Distraction-Free Productivity and Collaborative Study  



## 📌 Overview  
**BLOCK ME: Commit to Focus** is a browser-native productivity extension designed to combat digital distractions using enforced website blocking, Pomodoro timers, gamification, real-time group study rooms, and integrated AI tools.

Unlike traditional apps, BLOCK ME uses **Chrome’s Declarative Net Request API** for **tamper-proof blocking**, making it highly reliable.

---

## 🎯 Features

### 🔒 Website Blocking
- Network-layer enforcement using Chrome DNR  
- Redirects distractions to a motivational page  

### ⏳ Pomodoro Focus System
- Customizable timer (1–180 mins)  
- Auto-loop, pause, resume  
- Runs even when the popup is closed  

### 🏅 Gamification System
- XP rewards  
- Daily streaks  
- 10+ unlockable badges  

### 👥 Group Study Mode
- Join/create 5-digit rooms  
- Real-time synced timer & blocklist  
- Firebase-based presence + chat  

### 🤖 AI Learning Tools
- **AI Summarizer** (topic → concise notes)  
- **AI Quiz Generator** (MCQs + short answers)  
- XP for quiz performance  

---

## 🧱 System Architecture

### Core Components
- Popup UI  
- Background Service Worker  
- Blocked Page Renderer  
- Local Storage Module  
- Firebase Realtime Sync Module  

---

## 🛠 Tech Stack

### Frontend
- HTML, CSS, JS  
- Manifest V3  
- Google Fonts & Material Icons  

### Backend Logic
- Chrome APIs (DNR, Storage, Alarms, Messaging)

### Cloud
- Firebase Realtime Database

### AI
- Google Gemini API

---

## 📂 Folder Structure

```plaintext
block-me/
│── manifest.json
│── background.js
│── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
│── blocked/
│   ├── blocked.html
│   ├── blocked.js
│   └── blocked.css
│── assets/
│   ├── quotes.json
│   ├── puzzles.json
│   └── icons/
│── firebase/
│   ├── firebase.js
│── ai/
│   ├── summarizer.js
│   └── quiz.js
└── README.md
```

---

## 📥 Installation

### 1. Clone Repository
```bash
git clone https://github.com/rohanp031/blockme
cd blockme
```

### 2. Load in Chrome
1. Open `chrome://extensions`  
2. Enable Developer Mode  
3. Click Load Unpacked  
4. Choose project folder  

### 3. Add API Keys
Update:  
- firebase.js  
- summarizer.js  
- quiz.js  

---

## 🚀 Workflow

### Solo Mode
1. Start a focus session  
2. Blocking rules activate  
3. Distraction attempts → blocked page  
4. XP and streak update  

### Group Mode
1. Host creates room  
2. Others join  
3. Shared settings sync live  
4. Chat + presence indicators  


---

## ⭐ Support
If you like this project, give it a **star ⭐ on GitHub!**
