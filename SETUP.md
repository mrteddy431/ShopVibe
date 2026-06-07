# 🛒 ShopVibe — Setup Guide

## ✅ Quick Summary
You need to do 3 things:
1. Get credentials from Firebase Console
2. Paste them into `server/.env`
3. Run `node server.js`

---

## 🔥 Step 1: Open Firebase Project Settings

1. Go to **https://console.firebase.google.com/**
2. Click your **"ShopVibe"** project
3. Click the **⚙️ gear icon** (top-left, next to "Project Overview")
4. Click **"Project settings"**

---

## 🔑 Step 2: Generate the Private Key

1. Click the **"Service accounts"** tab at the top of Project Settings
2. Click the blue **"Generate new private key"** button
3. Click **"Generate key"** in the popup
4. A JSON file downloads to your device — **keep this file safe!**

---

## 🗄️ Step 3: Enable Firestore Database

1. In the **left sidebar**, click **"Build"** to expand it
2. Click **"Firestore Database"**
3. Click **"Create database"**
4. Select **"Start in test mode"** (second option)
5. Click **Next**, pick any location, click **"Enable"**

---

## ⚙️ Step 4: Fill in server/.env

Open the downloaded JSON file. It looks like this:

```json
{
  "project_id": "shopvibe-a1b2c",
  "client_email": "firebase-adminsdk-xyz@shopvibe-a1b2c.iam.gserviceaccount.com",
  "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvg...\n-----END PRIVATE KEY-----\n",
  ...other fields...
}
```

Now open the file `server/.env` and paste those 3 values:

```
FIREBASE_PROJECT_ID=shopvibe-a1b2c
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xyz@shopvibe-a1b2c.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvg...\n-----END PRIVATE KEY-----\n"
JWT_SECRET=shopvibe_secret_2026
PORT=3000
```

⚠️ **Important:** For the private key, paste the ENTIRE value from the JSON including all the `\n` parts. Keep the quotes around it.

---

## 🚀 Step 5: Start the Server

```bash
cd server
npm install
node server.js
```

You should see:
```
🛒 ==========================================
   ShopVibe API Server
   Running on http://localhost:3000
   Firestore: shopvibe-a1b2c
🛒 ==========================================
```

---

## 🌐 Step 6: Open the Website

Open **http://localhost:3000** in your browser. Done! 🎉

Now when users sign up or place orders, the data is stored in your Firebase Firestore database. You can view it at:

**Firebase Console → Build → Firestore Database**

You'll see two collections:
- **`users`** — all registered accounts (passwords are hashed)
- **`orders`** — all placed orders

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/signup` | Create account → Firestore |
| `POST` | `/api/login` | Sign in → returns JWT |
| `GET` | `/api/me` | Get user profile |
| `PUT` | `/api/me` | Update profile |
| `POST` | `/api/orders` | Place order (logged in) |
| `POST` | `/api/orders/guest` | Place order (guest) |
| `GET` | `/api/orders` | Get order history |
| `GET` | `/api/health` | Health check |

---

## 🔒 Security

- Passwords are **hashed with bcrypt** (never stored as plain text)
- Auth uses **JWT tokens** (7-day expiry)
- All input is validated server-side

---

## 🚀 Deploy to Production

You can deploy the server for free to:
- **Render.com** — easiest, free tier available
- **Railway.app** — simple deployment
- **Google Cloud Run** — scales automatically

Set the same environment variables in your hosting provider's dashboard.
