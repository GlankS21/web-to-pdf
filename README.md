# Web-to-PDF Converter

Ứng dụng chuyển đổi URL/HTML sang PDF và ảnh screenshot, với tính năng preview trực tiếp, block mode (chọn element để ẩn khỏi PDF), và lịch sử chuyển đổi.

---

## Tech Stack

| Layer | Công nghệ |
|---|---|
| Backend | Node.js + Express 5, Puppeteer + Stealth plugin, MongoDB/Mongoose |
| Frontend | React 19 + TypeScript, Vite, Tailwind CSS v4, Zustand |
| Auth | JWT cookie, Refresh token, Google OAuth, email reset (Resend) |
| Deploy | Backend → Fly.io · Frontend → Vercel |

---


## Demo env backend
```
MONGODB_URI=
JWT_SECRET=
REFRESH_TOKEN_SECRET=
GOOGLE_CLIENT_ID=
RESEND_API_KEY=
CLIENT_URL=http://localhost:5173
```

## Demo env frontend
```
VITE_GOOGLE_CLIENT_ID=
```