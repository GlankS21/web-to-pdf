import fs from 'fs';
import ConversionHistory from '../models/History.js';

export const getHistory = async (req, res) => {
  try {
    const items = await ConversionHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .select('-filePath');
    res.json(items);
  } catch (error) {
    console.error('Error getHistory', error);
    res.status(500).json({ message: 'Error' });
  }
};

export const downloadHistory = async (req, res) => {
  try {
    const item = await ConversionHistory.findOne({ _id: req.params.id, userId: req.user._id });
    if (!item) return res.status(404).json({ message: 'Not found' });
    try {
      await fs.promises.access(item.filePath);
    } catch {
      return res.status(410).json({ message: 'File no longer exists' });
    }
    res.download(item.filePath, item.filename);
  } catch (error) {
    console.error('Error downloadHistory', error);
    res.status(500).json({ message: 'Error' });
  }
};

export const deleteHistory = async (req, res) => {
  try {
    const item = await ConversionHistory.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!item) return res.status(404).json({ message: 'Not found' });
    try {
      await fs.promises.unlink(item.filePath);
    } catch {
      // File already deleted or doesn't exist
    }
    res.sendStatus(204);
  } catch (error) {
    console.error('Error deleteHistory', error);
    res.status(500).json({ message: 'Error' });
  }
};

export const cleanupOldFiles = async () => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const oldRecords = await ConversionHistory.find({ createdAt: { $lt: sevenDaysAgo } });

    // Delete files
    for (const record of oldRecords) {
      try {
        await fs.promises.unlink(record.filePath);
      } catch {
        // File doesn't exist, continue
      }
    }

    // Delete all DB records in one query (not one-by-one)
    if (oldRecords.length > 0) {
      await ConversionHistory.deleteMany({ _id: { $in: oldRecords.map(r => r._id) } });
    }

    console.log(`Cleaned up ${oldRecords.length} old files`);
  } catch (error) {
    console.error('Error cleanupOldFiles', error);
  }
};
