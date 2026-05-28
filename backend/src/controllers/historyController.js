import fs from 'fs';
import path from 'path';
import ConversionHistory from '../models/History.js';
import { downloadObject, deleteObject, streamObjectToResponse } from '../libs/storage.js';

export const getHistory = async (req, res) => {
  try {
    const items = await ConversionHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .select('-filePath -fileKey');
    res.json(items);
  } catch (error) {
    console.error('Error getHistory', error);
    res.status(500).json({ message: 'Error' });
  }
};

const getMimeType = (filename, type) => {
  if (type === 'url-to-image') {
    const ext = path.extname(filename).toLowerCase();
    if (ext === '.jpeg' || ext === '.jpg') return 'image/jpeg';
    if (ext === '.webp') return 'image/webp';
    return 'image/png';
  }
  return 'application/pdf';
};

export const downloadHistory = async (req, res) => {
  try {
    const item = await ConversionHistory.findOne({ _id: req.params.id, userId: req.user._id });
    if (!item) return res.status(404).json({ message: 'Not found' });

    if (item.fileKey) {
      try {
        return await streamObjectToResponse(item.fileKey, res, item.filename, getMimeType(item.filename, item.type));
      } catch (err) {
        console.warn('[downloadHistory] cloud download failed:', err.message);
      }
    }

    if (item.filePath) {
      try {
        await fs.promises.access(item.filePath);
        return res.download(item.filePath, item.filename);
      } catch {
        // fallback to unavailable local file
      }
    }

    return res.status(410).json({ message: 'File no longer exists' });
  } catch (error) {
    console.error('Error downloadHistory', error);
    res.status(500).json({ message: 'Error' });
  }
};

export const deleteHistory = async (req, res) => {
  try {
    const item = await ConversionHistory.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!item) return res.status(404).json({ message: 'Not found' });

    if (item.fileKey) {
      try {
        await deleteObject(item.fileKey);
      } catch {
        // continue if cloud object is already gone
      }
    }

    if (item.filePath) {
      try {
        await fs.promises.unlink(item.filePath);
      } catch {
        // File already deleted or doesn't exist
      }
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
        if (record.fileKey) {
          await deleteObject(record.fileKey);
        } else if (record.filePath) {
          await fs.promises.unlink(record.filePath);
        }
      } catch {
        // File doesn't exist, continue
      }
    }

    if (oldRecords.length > 0) {
      await ConversionHistory.deleteMany({ _id: { $in: oldRecords.map(r => r._id) } });
    }

    console.log(`Cleaned up ${oldRecords.length} old files`);
  } catch (error) {
    console.error('Error cleanupOldFiles', error);
  }
};
