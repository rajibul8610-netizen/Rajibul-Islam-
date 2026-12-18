# RelayChat — Custom OpenAI-Compatible Mobile Chat App

A mobile-first Android & Web chat client built with **React + TypeScript + Tailwind CSS + Capacitor** for chatting with your own OpenAI-compatible (`/v1/chat/completions`) API server.

- **No hardcoded AI models**: Zero built-in models, endpoints, or API keys are prefilled or hardcoded.
- **Full Settings Page**: Configure, save, switch, and test your own **Base URL**, **API Key**, **Model Name**, **System Prompt**, **Temperature**, **Max Tokens**, and **SSE Streaming**.
- **Native Android HTTP (`CapacitorHttp`)**: Enabled in `capacitor.config.json` with `usesCleartextTraffic="true"` in `AndroidManifest.xml` so the APK can connect to both HTTPS and local/LAN HTTP servers without browser CORS restrictions.

---

## GitHub থেকে সরাসরি APK তৈরি করার নিয়ম (Build APK on GitHub)

1. এই সম্পূর্ণ প্রজেক্টটি আপনার **GitHub repository**-তে আপলোড/পুশ (`main` বা `master` ব্রাঞ্চে) করুন।
2. GitHub-এ আপনার রিপোজিটরির **Actions** ট্যাবে যান।
3. **Build Android APK** নামের workflow-টি স্বয়ংক্রিয়ভাবে চালু হবে (অথবা **Run workflow** বাটনে ক্লিক করে চালাতে পারেন)।
4. বিল্ড সফল হলে নিচে **Artifacts** সেকশন থেকে **`RelayChat-debug-apk`** জিপ ফাইলটি ডাউনলোড করুন এবং ভেতরের `app-debug.apk` ফাইলটি আপনার Android ফোনে ইনস্টল করুন।

---

## Local Development & Manual APK Build

```bash
# 1. Install dependencies
npm install

# 2. Run web dev server (port 3000)
npm run dev

# 3. Build web assets and sync into Android project
npm run cap:sync

# 4. Build Debug APK locally (requires Java 21 & Android SDK)
cd android && ./gradlew assembleDebug
```

The generated APK will be located at:
`android/app/build/outputs/apk/debug/app-debug.apk`
