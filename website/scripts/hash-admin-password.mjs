import crypto from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Usage: node website/scripts/hash-admin-password.mjs "<strong-password-min-8-chars>"');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const derived = crypto.scryptSync(password, salt, 64).toString('hex');
const sessionSecret = crypto.randomBytes(32).toString('hex');

console.log('\nPaste these into your Hostinger Web App .env variables:\n');
console.log(`ADMIN_EMAIL=admin@techseed.lk`);
console.log(`ADMIN_PASSWORD_HASH=${salt}:${derived}`);
console.log(`ADMIN_SESSION_SECRET=${sessionSecret}`);
console.log('\nKeep these secret — never commit them to Git.\n');
