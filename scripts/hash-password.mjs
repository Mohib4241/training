// Prints a salt and a PBKDF2-SHA256 hash for a new password, ready to paste into src/models/users.model.jsx.
//   node scripts/hash-password.mjs 'the-new-password'
// Pass the password as the argument, not through a file. It is a demo gate: the hash sits in the public bundle.
import './jsx-loader.mjs';
const {hashPassword,newSalt,ITERATIONS}=await import('../src/models/password.model.jsx');
const password=process.argv[2];
if(!password){console.error("Usage: node scripts/hash-password.mjs '<password>'");process.exit(1);}
const salt=newSalt();
console.log(JSON.stringify({salt,iterations:ITERATIONS,hash:await hashPassword(password,salt)},null,1));
