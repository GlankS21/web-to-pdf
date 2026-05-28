import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import authRouter from './routes/authRoute.js';
import convertRouter from './routes/convertRoute.js';
import historyRouter from './routes/historyRoute.js';

const app = express();

app.use(cors({
  origin: (origin, cb) => {
    const allowed = process.env.CLIENT_URL || '';
    if (!origin || origin === allowed || origin.endsWith('.vercel.app')) cb(null, origin);
    else cb(new Error('CORS not allowed'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '50mb' })); 
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());

// minimal health endpoint for smoke tests
app.get('/__health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRouter);
app.use('/api/convert', convertRouter);
app.use('/api/history', historyRouter);

export default app;
