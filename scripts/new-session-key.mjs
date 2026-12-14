// Prints a new SESSION_KEY (64 hex characters) for the token signing key: node scripts/new-session-key.mjs
import {randomBytes} from 'node:crypto';
console.log(`SESSION_KEY=${randomBytes(32).toString('hex')}`);
