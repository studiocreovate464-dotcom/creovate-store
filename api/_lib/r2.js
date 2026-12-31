/**
 * Object storage integration via S3-compatible SDK.
 * Supports Cloudflare R2 (R2_*) and Vercel S3-compatible integrations (AWS_ENDPOINT_URL_S3 / AWS_*).
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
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

function resolveStorageSettings() {
  const r2Ready = REQUIRED_R2_ENVS.every((k) => process.env[k] && process.env[k].trim());
  if (r2Ready) {
    return {
      provider: 'cloudflare-r2',
      endpoint: `https://${process.env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`,
      region: 'auto',
      accessKeyId: process.env.R2_ACCESS_KEY_ID.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY.trim(),
      bucket: process.env.R2_BUCKET_NAME.trim(),
      publicUrl: process.env.R2_PUBLIC_URL.trim().replace(/\/+$/, ''),
    };
  }

  const s3Endpoint = (process.env.AWS_ENDPOINT_URL_S3 || process.env.AWS_ENDPOINT_URL || '').trim();
  const s3Key = (process.env.AWS_ACCESS_KEY_ID || '').trim();
  const s3Secret = (process.env.AWS_SECRET_ACCESS_KEY || '').trim();
  const s3Bucket = (
    process.env.BUCKET_NAME ||
    process.env.S3_BUCKET_NAME ||
    process.env.S3_BUCKET ||
    process.env.AWS_BUCKET_NAME ||
    process.env.AWS_BUCKET ||
    process.env.AWS_S3_BUCKET ||
    process.env.AWS_S3_BUCKET_NAME ||
    process.env.TIGRIS_BUCKET ||
    process.env.TIGRIS_BUCKET_NAME ||
    process.env.TIGRIS_STORAGE_BUCKET ||
    process.env.STORAGE_BUCKET ||
    process.env.R2_BUCKET_NAME ||
    ''
  ).trim();

  if (s3Endpoint && s3Key && s3Secret && s3Bucket) {
    const cleanEndpoint = s3Endpoint.replace(/\/+$/, '');
    const customPublic = (process.env.R2_PUBLIC_URL || process.env.S3_PUBLIC_URL || '').trim().replace(/\/+$/, '');
    return {
      provider: 's3-compatible',
      endpoint: s3Endpoint,
      region: (process.env.AWS_REGION || 'auto').trim(),
      accessKeyId: s3Key,
      secretAccessKey: s3Secret,
      bucket: s3Bucket,
      publicUrl: customPublic || `${cleanEndpoint}/${s3Bucket}`,
      hasExplicitPublicUrl: Boolean(customPublic),
    };
  }

  return null;
}

export function getR2ConfigStatus() {
  const resolved = resolveStorageSettings();
  if (resolved) {
    return {
      configured: true,
      provider: resolved.provider,
      missingEnv: [],
      bucket: resolved.bucket,
      publicUrl: resolved.publicUrl,
    };
  }
  const hasS3Creds = Boolean(
    (process.env.AWS_ENDPOINT_URL_S3 || process.env.AWS_ENDPOINT_URL || '').trim() &&
      (process.env.AWS_ACCESS_KEY_ID || '').trim() &&
      (process.env.AWS_SECRET_ACCESS_KEY || '').trim()
  );
  const missing = hasS3Creds
    ? ['BUCKET_NAME (or R2_BUCKET_NAME)']
    : REQUIRED_R2_ENVS.filter((k) => !process.env[k] || !process.env[k].trim());
  return {
    configured: false,
    provider: 'none',
    missingEnv: missing,
    bucket: process.env.R2_BUCKET_NAME || '',
    publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
  };
}

function getR2Client() {
  const cfg = resolveStorageSettings();
  if (!cfg) return null;
  const client = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  return { client, cfg };
}

export function buildStorageKey(prefix, cleanName) {
  const safePrefix = String(prefix || 'uploads').replace(/[^a-zA-Z0-9/_-]/g, '');
  const id = crypto.randomBytes(8).toString('hex');
  return `${safePrefix}/${Date.now()}-${id}-${cleanName}`;
}

export function buildPublicUrl(storageKey) {
  const cfg = resolveStorageSettings();
  const base = (cfg?.publicUrl || process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
  return `${base}/${storageKey}`;
}

export async function createPresignedPut({ key, contentType, contentLength }) {
  const ctx = getR2Client();
  if (!ctx) throw new Error('Object storage is not configured');

  const command = new PutObjectCommand({
    Bucket: ctx.cfg.bucket,
    Key: key,
    ContentType: contentType,
    ContentLength: contentLength,
  });

  const uploadUrl = await getSignedUrl(ctx.client, command, { expiresIn: 900 });
  return {
    uploadUrl,
    storageKey: key,
    publicUrl: buildPublicUrl(key),
    expiresInSeconds: 900,
  };
}

export async function createPresignedGet({ key, fileName = '' }) {
  const ctx = getR2Client();
  if (!ctx) throw new Error('Object storage is not configured');

  const command = new GetObjectCommand({
    Bucket: ctx.cfg.bucket,
    Key: key,
    ...(fileName
      ? { ResponseContentDisposition: `attachment; filename="${String(fileName).replace(/"/g, '')}"` }
      : {}),
  });

  return getSignedUrl(ctx.client, command, { expiresIn: 900 });
}

export async function initiateMultipartUpload({ key, contentType }) {
  const ctx = getR2Client();
  if (!ctx) throw new Error('Object storage is not configured');

  const res = await ctx.client.send(
    new CreateMultipartUploadCommand({
      Bucket: ctx.cfg.bucket,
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
  const ctx = getR2Client();
  if (!ctx) throw new Error('Object storage is not configured');

  const command = new UploadPartCommand({
    Bucket: ctx.cfg.bucket,
    Key: key,
    UploadId: uploadId,
    PartNumber: Number(partNumber),
  });

  const uploadUrl = await getSignedUrl(ctx.client, command, { expiresIn: 900 });
  return { uploadUrl, partNumber: Number(partNumber) };
}

export async function completeMultipartUpload({ key, uploadId, parts }) {
  const ctx = getR2Client();
  if (!ctx) throw new Error('Object storage is not configured');

  const sortedParts = [...parts]
    .map((p) => ({
      PartNumber: Number(p.partNumber || p.PartNumber),
      ETag: String(p.eTag || p.ETag),
    }))
    .sort((a, b) => a.PartNumber - b.PartNumber);

  await ctx.client.send(
    new CompleteMultipartUploadCommand({
      Bucket: ctx.cfg.bucket,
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
  const ctx = getR2Client();
  if (!ctx) throw new Error('Object storage is not configured');

  await ctx.client.send(
    new AbortMultipartUploadCommand({
      Bucket: ctx.cfg.bucket,
      Key: key,
      UploadId: uploadId,
    })
  );
}

export async function verifyUploadedObject(key) {
  const ctx = getR2Client();
  if (!ctx) return null;
  try {
    const head = await ctx.client.send(
      new HeadObjectCommand({
        Bucket: ctx.cfg.bucket,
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
