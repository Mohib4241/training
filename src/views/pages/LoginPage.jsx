// The sign-in page. The three accounts live in the users model (their hashes are settings); nobody registers here.
import {useRef,useState} from 'react';
import {signIn} from '../../controllers/auth.controller.jsx';

export default function LoginPage(){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[shown,setShown]=useState(false),pw=useRef(null);
 // the eye button turns the password box between dots and letters; the page never keeps what was typed
 const toggle=()=>{setShown(on=>{if(pw.current)pw.current.type=on?'password':'text';return !on;});};
 const submit=async event=>{
  event.preventDefault();
  const form=new FormData(event.currentTarget);
  setBusy(true);setError('');
  try{await signIn(String(form.get('username')),String(form.get('password')));}
  catch(problem){setError(problem.message);setBusy(false);}
 };
 // the form comes first in the page for keyboard and screen readers; the brand panel is placed on the left by the grid in login.css
 return <main className="lv-login">
  <form onSubmit={submit} aria-labelledby="login-title">
   <span className="eyebrow">Training portal</span>
   <h1 id="login-title">Sign in</h1>
   <p className="lv-lead">Sign in with your username and password.</p>
   <label htmlFor="login-username">Username</label>
   <input id="login-username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Your username" required/>
   <label htmlFor="login-password">Password</label>
   <div className="lv-pass">
    <input id="login-password" name="password" type="password" autoComplete="current-password" ref={pw} placeholder="Your password" required/>
    <button type="button" className="lv-eye" onClick={toggle} aria-pressed={shown} aria-controls="login-password">{shown?'Hide':'Show'}</button>
   </div>
   {error&&<p className="lv-error" role="alert">{error}</p>}
   <button type="submit" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
   <p>Use the username and password you were given.</p>
  </form>
  <aside className="lv-brand">
   <p className="lv-brand-name">Training Academy<small>Facilities management</small></p>
   <div className="lv-brand-copy">
    <span className="lv-rule"/>
    <p className="lv-headline">Better buildings start with better trained teams.</p>
    <p className="lv-sub">Learn each machine in 3D, practise its maintenance step by step, and work through the checklists.</p>
   </div>
   <div className="lv-skyline" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
   <p className="lv-fine">© Training Academy</p>
  </aside>
 </main>;
}
