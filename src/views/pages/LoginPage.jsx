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
 // nothing but the form: the page shows the sign-in box and nothing else
 return <main className="lv-login">
  <form onSubmit={submit} aria-labelledby="login-title">
   <p className="lv-name">Training Academy</p>
   <h1 id="login-title">Sign in</h1>
   <label htmlFor="login-username">Username</label>
   <input id="login-username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Your username" required/>
   <label htmlFor="login-password">Password</label>
   <div className="lv-pass">
    <input id="login-password" name="password" type="password" autoComplete="current-password" ref={pw} placeholder="Your password" required/>
    <button type="button" className="lv-eye" onClick={toggle} aria-pressed={shown} aria-controls="login-password">{shown?'Hide':'Show'}</button>
   </div>
   {error&&<p className="lv-error" role="alert">{error}</p>}
   <button type="submit" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
  </form>
 </main>;
}
