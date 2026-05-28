import 'dotenv/config';
import cron from 'node-cron';
import { connectDB } from './libs/db.js';
import app from './server.js';
import { cleanupOldFiles } from './controllers/historyController.js';

const PORT = process.env.PORT || 5001;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

  cron.schedule('0 2 * * *', () => {
    console.log('Running cleanup job for old files...');
    cleanupOldFiles();
  });
}).catch(err => {
  console.error('Failed to connect DB or start server:', err);
  process.exit(1);
});
