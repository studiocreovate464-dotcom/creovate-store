#!/usr/bin/env node
/**
 * Generate a secure scrypt password hash for ADMIN_PASSWORD_HASH.
 * Usage: npm run admin:hash -- "YourStrongPassword"
 */

import crypto from 'crypto';

const password = process.argv[2];
if (!password || password.length < 10) {
  console.error('Usage: npm run admin:hash -- "YourStrongPassword" (min 10 chars)');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const derived = crypto.scryptSync(password, salt, 64).toString('hex');
console.log(`ADMIN_PASSWORD_HASH=scrypt$${salt}$${derived}`);
