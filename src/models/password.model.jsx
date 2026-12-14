// Model: salted PBKDF2-SHA256 for the demo sign-in. Pure (WebCrypto only: the browser and Node 18+ both have it).
// A client-side hash proves nothing to a real attacker (the bundle is public); it only keeps the passwords out of the source.
export const ITERATIONS=210000,HASH_BITS=256;

const enc=new TextEncoder();
export const toHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const fromHex=hex=>{
 if(typeof hex!=='string'||hex.length%2||/[^0-9a-f]/i.test(hex))throw new TypeError('not a hex string');
 return Uint8Array.from(hex.match(/../g)||[],pair=>parseInt(pair,16));
};
/** A fresh random salt as hex (16 bytes). */
export const newSalt=()=>toHex(crypto.getRandomValues(new Uint8Array(16)));

/** PBKDF2-SHA256 of `password` with a hex salt, as hex. */
export async function hashPassword(password,saltHex,iterations=ITERATIONS){
 const key=await crypto.subtle.importKey('raw',enc.encode(String(password)),'PBKDF2',false,['deriveBits']);
 return toHex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:fromHex(saltHex),iterations},key,HASH_BITS)));
}

/** Compares two strings without stopping at the first difference (the work depends only on the longer length). */
export function constantTimeEqual(a,b){
 const x=String(a),y=String(b),n=Math.max(x.length,y.length);
 let diff=x.length^y.length;
 for(let i=0;i<n;i++)diff|=(x.charCodeAt(i)||0)^(y.charCodeAt(i)||0);
 return diff===0;
}
