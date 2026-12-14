// The app has no sign-in: no login page, no account, token, session or role code, no account settings, and Home shows both services to everyone.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const files=dir=>readdirSync(dir).flatMap(name=>{if(['node_modules','dist','.git','tmp'].includes(name))return [];const path=join(dir,name);return statSync(path).isDirectory()?files(path):[path];});
const read=file=>readFileSync(join(root,file),'utf8');

test('no sign-in files are left',()=>{
 for(const file of ['src/views/pages/LoginPage.jsx','src/views/pages/NoAccessPage.jsx','src/views/login','src/models/users.model.jsx','src/models/password.model.jsx','src/models/token.model.jsx','src/models/access.model.jsx','src/controllers/auth.controller.jsx','src/controllers/access.controller.jsx','src/services/session.service.jsx','scripts/hash-password.mjs','scripts/new-session-key.mjs','.env.example'])assert.equal(existsSync(join(root,file)),false,file);
});

test('no sign-in code, account setting or session key is read anywhere in the shipped code or the host files',()=>{
 const shipped=[...files(join(root,'src')),join(root,'build.mjs'),join(root,'server.mjs'),join(root,'render.yaml'),join(root,'package.json')];
 for(const file of shipped){
  const body=readFileSync(file,'utf8'),name=relative(root,file);
  assert.doesNotMatch(body,/SESSION_KEY|SOFT_SALT|ADMIN_HASH|__USERS_ENV__|signIn|signOut|startSession|useSession|verifyLogin|PBKDF2|ta-refresh|NoAccess|LoginPage/,name);
 }
});

test('the docs say the app is open to everyone and mention no accounts or tokens',()=>{
 const text=[read('README.md'),read('docs/ARCHITECTURE.md'),read('docs/DEVELOPMENT_GUIDELINES.md')].join('\n');
 assert.match(text,/no sign-in/i);
 assert.doesNotMatch(text,/refresh token|access token|SESSION_KEY|hash-password|_SALT|\bpassword\b/i);
});
