import { pipeline } from 'stream/promises';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

const bucket = process.env.YC_STORAGE_BUCKET;
const region = process.env.YC_STORAGE_REGION || 'ru-central1';
const endpoint = process.env.YC_STORAGE_ENDPOINT || 'https://storage.yandexcloud.net';
const accessKeyId = process.env.YC_STORAGE_ACCESS_KEY_ID;
const secretAccessKey = process.env.YC_STORAGE_SECRET_ACCESS_KEY;

if (!bucket || !accessKeyId || !secretAccessKey) {
  throw new Error('Missing Yandex.Cloud storage environment variables: YC_STORAGE_BUCKET, YC_STORAGE_ACCESS_KEY_ID, YC_STORAGE_SECRET_ACCESS_KEY');
}

const s3 = new S3Client({
  region,
  endpoint,
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
  forcePathStyle: true,
});

export const uploadObject = async (key, body, contentType) => {
  await s3.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
  }));
  return key;
};

export const downloadObject = async (key) => {
  return s3.send(new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  }));
};

export const deleteObject = async (key) => {
  await s3.send(new DeleteObjectCommand({
    Bucket: bucket,
    Key: key,
  }));
};

export const streamObjectToResponse = async (key, res, filename, contentType) => {
  const object = await downloadObject(key);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const body = object.Body;
  if (body?.pipe) {
    await pipeline(body, res);
    return;
  }

  if (typeof body?.[Symbol.asyncIterator] === 'function') {
    for await (const chunk of body) {
      res.write(chunk);
    }
    return res.end();
  }

  return res.send(body);
};
