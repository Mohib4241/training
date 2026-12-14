// Model: the three demo accounts. Only salted PBKDF2-SHA256 hashes are kept here (make one with scripts/hash-password.mjs).
// This is a demo gate: the bundle is public, so anyone can read these hashes and try guesses offline. Real protection needs a backend.
import {hashPassword,constantTimeEqual,ITERATIONS} from './password.model.jsx';

export const USERS=Object.freeze([
 {username:'soft',role:'soft',salt:'078cf8310da37a53195cc87267b6ed52',iterations:ITERATIONS,hash:'bf1cdcce36fbf0b639bb95e6d1caca14bd02d41e937997b6907fdb6f68f29c27'},
 {username:'hard',role:'hard',salt:'d1b2a4749092e909634c68284d927ff8',iterations:ITERATIONS,hash:'20283e3eb2694559b144e59e9fbc2f5ef959dcdd6d64229884423960253a44cf'},
 {username:'admin',role:'admin',salt:'40fb0cf8ce7deed18d40a3c13396c159',iterations:ITERATIONS,hash:'d9816bf1688c0f0b8db193cc36194bfcb6b27a1a517b095d1808c102027525ba'}
].map(Object.freeze));

/** The account with this name (names are lower case), or null. */
export const findUser=name=>USERS.find(user=>user.username===String(name??'').trim().toLowerCase())||null;
/** The role of a username kept in the tab, or null. A stored role is never trusted: it is looked up again. */
export const roleOf=name=>findUser(name)?.role??null;

// an unknown name still costs one full hash, so the answer time does not tell which names exist
const DECOY=USERS[0];
/** The account when the name and password match, else null. Never throws for a wrong name or password. */
export async function verifyLogin(username,password,users=USERS){
 const user=users.find(item=>item.username===String(username??'').trim().toLowerCase())||null,target=user||DECOY;
 const hash=await hashPassword(String(password??''),target.salt,target.iterations);
 return constantTimeEqual(hash,target.hash)&&user?user:null;
}
