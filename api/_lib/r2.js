/**
 * Cloudflare R2 object storage integration via S3-compatible SDK.
 */

import {
  S3Client,
  PutObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';

const REQUIRED_R2_ENVS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_PUBLIC_URL',
];

export function getR2ConfigStatus() {
  const missing = REQUIRED_R2_ENVS.filter((k) => !process.env[k] || !process.env[k].trim());
  return {
    configured: missing.length === 0,
    missingEnv: missing,
    bucket: process.env.R2_BUCKET_NAME || '',
    publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
  };
}

function getR2Client() {
  const status = getR2ConfigStatus();
  if (!status.configured) {
    return null;
  }
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY.trim(),
    },
  });
}

export function buildStorageKey(prefix, cleanName) {
  const safePrefix = String(prefix || 'uploads').replace(/[^a-zA-Z0-9/_-]/g, '');
  const id = crypto.randomBytes(8).toString('hex');
  return `${safePrefix}/${Date.now()}-${id}-${cleanName}`;
}

export function buildPublicUrl(storageKey) {
  const base = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
  return `${base}/${storageKey}`;
}

export async function createPresignedPut({ key, contentType, contentLength }) {
  const client = getR2Client();
  if (!client) throw new Error('Cloudflare R2 is not configured');

  const command = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME.trim(),
    Key: key,
    ContentType: contentType,
    ContentLength: contentLength,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
  return {
    uploadUrl,
    storageKey: key,
    publicUrl: buildPublicUrl(key),
    expiresInSeconds: 900,
  };
}

export async function initiateMultipartUpload({ key, contentType }) {
  const client = getR2Client();
  if (!client) throw new Error('Cloudflare R2 is not configured');

  const res = await client.send(
    new CreateMultipartUploadCommand({
      Bucket: process.env.R2_BUCKET_NAME.trim(),
      Key: key,
      ContentType: contentType,
    })
  );

  return {
    uploadId: res.UploadId,
    storageKey: key,
    publicUrl: buildPublicUrl(key),
  };
}

export async function createMultipartPartUrl({ key, uploadId, partNumber }) {
  const client = getR2Client();
  if (!client) throw new Error('Cloudflare R2 is not configured');

  const command = new UploadPartCommand({
    Bucket: process.env.R2_BUCKET_NAME.trim(),
    Key: key,
    UploadId: uploadId,
    PartNumber: Number(partNumber),
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
  return { uploadUrl, partNumber: Number(partNumber) };
}

export async function completeMultipartUpload({ key, uploadId, parts }) {
  const client = getR2Client();
  if (!client) throw new Error('Cloudflare R2 is not configured');

  const sortedParts = [...parts]
    .map((p) => ({
      PartNumber: Number(p.partNumber || p.PartNumber),
      ETag: String(p.eTag || p.ETag),
    }))
    .sort((a, b) => a.PartNumber - b.PartNumber);

  await client.send(
    new CompleteMultipartUploadCommand({
      Bucket: process.env.R2_BUCKET_NAME.trim(),
      Key: key,
      UploadId: uploadId,
      MultipartUpload: { Parts: sortedParts },
    })
  );

  return {
    storageKey: key,
    publicUrl: buildPublicUrl(key),
  };
}

export async function abortMultipartUpload({ key, uploadId }) {
  const client = getR2Client();
  if (!client) throw new Error('Cloudflare R2 is not configured');

  await client.send(
    new AbortMultipartUploadCommand({
      Bucket: process.env.R2_BUCKET_NAME.trim(),
      Key: key,
      UploadId: uploadId,
    })
  );
}

export async function verifyUploadedObject(key) {
  const client = getR2Client();
  if (!client) return null;
  try {
    const head = await client.send(
      new HeadObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME.trim(),
        Key: key,
      })
    );
    return {
      exists: true,
      contentLength: head.ContentLength || 0,
      contentType: head.ContentType || '',
    };
  } catch {
    return { exists: false };
  }
}
