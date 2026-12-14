// Test-only: sets the six account settings from the owner's demo passwords before the users model is read. Import it first.
// It is synchronous on purpose (a module with top-level await would not hold back the modules imported after it).
import {pbkdf2Sync,randomBytes} from 'node:crypto';
import {ITERATIONS} from '../../src/models/password.model.jsx';
export const DEMO={soft:'soft-Demo#2026',hard:'hard-Demo#2026',admin:'admin-Demo#2026'};
for(const [name,password] of Object.entries(DEMO)){const salt=randomBytes(16);process.env[`${name.toUpperCase()}_SALT`]=salt.toString('hex');process.env[`${name.toUpperCase()}_HASH`]=pbkdf2Sync(password,salt,ITERATIONS,32,'sha256').toString('hex');}
process.env.SESSION_KEY=randomBytes(32).toString('hex');
