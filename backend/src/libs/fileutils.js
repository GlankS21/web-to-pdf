import ConversionHistory from '../models/History.js';

export const createFilename = (url) => new URL(url).hostname.replace(/^www\./, '').split('.')[0] + '.pdf';

export const saveHistory = async (userId, type, filename, fileKey, sourceUrl = null) => {
  if (!userId) return;
  try {
    await ConversionHistory.create({ userId, type, filename, fileKey, sourceUrl });
  } catch (err) {
    console.error('Failed to save history:', err.message);
  }
};
