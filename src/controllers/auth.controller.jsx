// Controller: signing in and out against the users model (salts and hashes come from settings). No network: a demo gate, not real security.
import {useSyncExternalStore} from 'react';
import {getSession,setSession,subscribeSession,readKept,keep} from '../services/session.service.jsx';
import {verifyLogin,roleOf,signInReady} from '../models/users.model.jsx';

export const WRONG='Wrong username or password';
/** {status:'loading'|'out'|'in', user, role}; it changes when the person signs in or out. */
export const useSession=()=>useSyncExternalStore(subscribeSession,getSession,getSession);
/** Run once when the app starts: picks up the username kept in this tab and looks its role up again. */
export function startSession(){
 const user=readKept(),role=user?roleOf(user):null;
 setSession(role?{user,role}:null);
 if(user&&!role)keep('');
}
/** Throws an Error whose message can be shown to the person. */
export async function signIn(username,password){
 if(!signInReady)throw new Error('Sign-in is not set up yet: the account settings are missing');
 // WebCrypto exists only on https or localhost; say so instead of a raw error
 const found=await verifyLogin(username,password).catch(()=>{throw new Error('Sign-in needs a secure (https) connection');});
 if(!found)throw new Error(WRONG);
 keep(found.username);setSession({user:found.username,role:found.role});
}
export function signOut(){keep('');setSession(null);}
