// Shown instead of a page the person's role may not open.
export function NoAccessPage(){
 return <section id="no-access" className="lv-page">
  <div className="eyebrow">NOT IN YOUR ROLE</div>
  <h1>This page is not part of your role</h1>
  <p>Your menu shows everything you can open. If you need this page, ask your administrator.</p>
  <p><a href="#home">Go to the home page →</a></p>
 </section>;
}
