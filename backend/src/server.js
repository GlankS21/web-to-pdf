import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import cron from 'node-cron';
import { connectDB } from './libs/db.js';
import authRouter from './routes/authRoute.js';
import convertRouter from './routes/convertRoute.js';
import historyRouter from './routes/historyRoute.js';
import { cleanupOldFiles } from './controllers/historyController.js';

dotenv.config({ override: true }); 

const app = express();
const PORT = process.env.PORT || 5001;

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

app.use('/api/auth', authRouter);
app.use('/api/convert', convertRouter);
app.use('/api/history', historyRouter);

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

  cron.schedule('0 2 * * *', () => {
    console.log('Running cleanup job for old files...');
    cleanupOldFiles();
  });
});
