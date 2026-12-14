// Model: the three demo accounts (soft, hard, admin). Only salted PBKDF2-SHA256 hashes are used, and they come from settings, not from the code (make one with scripts/hash-password.mjs).
// This is a demo gate: the bundle is public, so anyone can read these hashes and try guesses offline. Real protection needs a backend.
import {hashPassword,constantTimeEqual,ITERATIONS} from './password.model.jsx';

// The salts and hashes are not in the repository: they are settings (SOFT_SALT, SOFT_HASH, HARD_SALT, ... ADMIN_HASH) read when the site is built.
// build.mjs copies those six values into the bundle as __USERS_ENV__; tests and scripts read process.env instead.
export const ACCOUNTS=Object.freeze([{username:'soft',role:'soft'},{username:'hard',role:'hard'},{username:'admin',role:'admin'}]);
/** The accounts whose salt and hash are both set (32 hex salt, 64 hex hash). An account with a missing or malformed value is left out, never half-set. */
export function usersFromEnv(env={}){
 return Object.freeze(ACCOUNTS.flatMap(({username,role})=>{
  const key=username.toUpperCase(),salt=String(env[`${key}_SALT`]??'').trim().toLowerCase(),hash=String(env[`${key}_HASH`]??'').trim().toLowerCase();
  return /^[0-9a-f]{32}$/.test(salt)&&/^[0-9a-f]{64}$/.test(hash)?[Object.freeze({username,role,salt,iterations:ITERATIONS,hash})]:[];
 }));
}
export const USERS=usersFromEnv(typeof __USERS_ENV__!=='undefined'?__USERS_ENV__:(globalThis.process?.env||{}));
/** False when no account is set up (the six settings are missing): sign-in then says so instead of "wrong password". */
export const signInReady=USERS.length>0;

/** The account with this name (names are lower case), or null. */
export const findUser=name=>USERS.find(user=>user.username===String(name??'').trim().toLowerCase())||null;
/** The role of a username kept in the tab, or null. A stored role is never trusted: it is looked up again. */
export const roleOf=name=>findUser(name)?.role??null;

// an unknown name still costs one full hash, so the answer time does not tell which names exist
const DECOY=USERS[0]||{salt:'0'.repeat(32),iterations:ITERATIONS,hash:'0'.repeat(64)};
/** The account when the name and password match, else null. Never throws for a wrong name or password. */
export async function verifyLogin(username,password,users=USERS){
 const user=users.find(item=>item.username===String(username??'').trim().toLowerCase())||null,target=user||DECOY;
 const hash=await hashPassword(String(password??''),target.salt,target.iterations);
 return constantTimeEqual(hash,target.hash)&&user?user:null;
}
