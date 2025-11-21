# Web App Integration Guide

This document explains how the Next.js web app and Expo web app are integrated to work on a single domain (configured via `NEXT_PUBLIC_APP_URL`).

## Architecture

- **Next.js App** (`/`): Landing page, login, signup, and marketing pages
- **Expo Web App** (`/app`): The mobile app UI running in the browser

Both are served from the same domain for seamless authentication and user experience.

## Build Process

### Development

1. Start Expo web dev server:
   ```bash
   cd mobile
   npx expo start --web
   ```
   This runs at `http://localhost:8081`

2. Start Next.js dev server:
   ```bash
   cd web
   npm run dev
   ```
   This runs at `http://localhost:3000`

3. For testing the integrated flow:
   - Visit `http://localhost:3000` for landing/login
   - After login, you'll be redirected to `http://localhost:3000/app`
   - In development, you can manually redirect to `http://localhost:8081` to see the Expo web app

### Production Build

1. Build Expo web app and copy to Next.js:
   ```bash
   cd web
   npm run build:expo
   ```
   This builds the Expo web app and copies it to `web/public/app/`

2. Build Next.js app:
   ```bash
   npm run build
   ```
   This includes the Expo web build automatically.

3. Deploy:
   - Deploy to Vercel (or your hosting platform)
   - Everything is served from a single domain
   - `yourdomain.com` → Next.js pages
   - `yourdomain.com/app` → Expo web app
   - Set `NEXT_PUBLIC_APP_URL` environment variable to your production domain

## File Structure

```
web/
├── public/
│   └── app/              # Expo web build output (generated)
│       ├── index.html
│       ├── _expo/
│       └── ...
├── app/
│   ├── (auth)/
│   │   ├── login/        # Redirects to /app after login
│   │   └── signup/       # Redirects to /app after signup
│   └── ...
└── scripts/
    └── build-expo-web.js # Build script
```

## Authentication Flow

1. User visits your domain (landing page) - configured via `NEXT_PUBLIC_APP_URL`
2. User clicks login → `yourdomain.com/login`
3. User logs in → Redirects to `yourdomain.com/app`
4. Expo web app loads and uses Supabase session (shared cookies)
5. User sees the mobile app UI in the browser

## Environment Variables

- `NEXT_PUBLIC_APP_URL`: Your production domain URL (e.g., `https://yourdomain.com`)
- `RESEND_FROM_EMAIL`: Email address (used for both Resend emails and VAPID web push contact)
- `VAPID_PRIVATE_KEY`: Private key for VAPID web push notifications

The build script automatically handles paths, no additional configuration needed.

## Notes

- The Expo web build output (`public/app/`) is gitignored
- It's generated during the build process
- For Vercel deployments, add `npm run build:expo` as a build step if needed
- Or configure Vercel to run the full `npm run build` which includes the Expo build

## Troubleshooting

### QR Code shows "No data found" on iPhone

If scanning the QR code from Expo dev server shows "no data found" on your iPhone, the QR code likely contains a local network URL that your phone can't access. Here are solutions:

**Solution 1: Use Tunnel Mode (Recommended)**
```bash
cd mobile
npm run start:tunnel
```
This creates a public URL that works from any device, even on different networks. The QR code will contain a URL like `exp://u.expo.dev/...` which your iPhone can access.

**Solution 2: Ensure Same Network**
- Make sure your computer and iPhone are on the same Wi-Fi network
- Check that your firewall isn't blocking port 8081
- Try accessing the URL manually in Safari on your iPhone

**Solution 3: Use LAN Mode Explicitly**
```bash
cd mobile
npx expo start --lan
```
Then manually type the IP address shown in the terminal into your iPhone's browser.

### Expo web app not loading at /app

1. Make sure you've run `npm run build:expo` first
2. Check that `web/public/app/index.html` exists
3. Verify Next.js rewrites in `next.config.ts` are correct

### Authentication not working

- Supabase cookies are shared across the domain
- Make sure both apps use the same Supabase project
- Check that session is being created correctly

### Build fails

- Make sure you're in the `web` directory when running build scripts
- Ensure Expo CLI is installed: `npm install -g expo-cli`
- Check that the mobile app builds successfully first

