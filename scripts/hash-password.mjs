// Prints a salt and a PBKDF2-SHA256 hash for a new password, as the two settings to paste into .env or the host's environment.
//   node scripts/hash-password.mjs soft 'the-new-password'      (name is soft, hard or admin)
// It is a demo gate: the values end up in the public bundle.
import './jsx-loader.mjs';
const {hashPassword,newSalt}=await import('../src/models/password.model.jsx');
const [name,password]=process.argv.slice(2);
if(!['soft','hard','admin'].includes(name)||!password){console.error("Usage: node scripts/hash-password.mjs <soft|hard|admin> '<password>'");process.exit(1);}
const salt=newSalt(),key=name.toUpperCase();
console.log(`${key}_SALT=${salt}\n${key}_HASH=${await hashPassword(password,salt)}`);
