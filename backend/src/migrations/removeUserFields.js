import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

async function migrateRemoveUserFields() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);

    console.log('Removing displayName, avatarUrl, avatarID fields from all users...');
    const result = await mongoose.connection.collection('users').updateMany(
      {},
      {
        $unset: {
          displayName: '',
          avatarUrl: '',
          avatarID: ''
        }
      }
    );

    console.log(`Migration completed: ${result.modifiedCount} documents updated`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateRemoveUserFields();
