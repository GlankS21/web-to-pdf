import fs from 'fs';
import ConversionHistory from '../models/History.js';

export const getHistory = async (req, res) => {
  try {
    const items = await ConversionHistory.find({ userId: req.user?._id })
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
    const item = await ConversionHistory.findOne({ _id: req.params.id, userId: req.user?._id });
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (!fs.existsSync(item.filePath)) return res.status(410).json({ message: 'File no longer exists' });
    res.download(item.filePath, item.filename);
  } catch (error) {
    console.error('Error downloadHistory', error);
    res.status(500).json({ message: 'Error' });
  }
};

export const deleteHistory = async (req, res) => {
  try {
    const item = await ConversionHistory.findOneAndDelete({ _id: req.params.id, userId: req.user?._id });
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (fs.existsSync(item.filePath)) fs.unlinkSync(item.filePath);
    res.sendStatus(204);
  } catch (error) {
    console.error('Error deleteHistory', error);
    res.status(500).json({ message: 'Error' });
  }
};
