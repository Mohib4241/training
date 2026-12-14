// The composition root: the controllers pick the route and what the role may open, the models describe them, and a view draws the result.
import {lazy,Suspense} from 'react';
import {useRoute} from './controllers/router.controller.jsx';
import {useShell} from './controllers/shell.controller.jsx';
import {AccessContext,useSessionAccess} from './controllers/access.controller.jsx';
import {useSession} from './controllers/auth.controller.jsx';
import {describeRoute} from './models/route.model.jsx';
import {canOpen} from './models/access.model.jsx';
import {AppShell} from './views/layout/AppShell.jsx';
import {NoAccessPage} from './views/pages/NoAccessPage.jsx';
import {ErrorBoundary} from './views/components/ErrorBoundary.jsx';

// the equipment screens, with the guide and their 3D engines, download only when an equipment page opens
const EquipmentScreen=lazy(()=>import('./views/screens/EquipmentScreen.jsx'));
const CataloguePage=lazy(()=>import('./views/pages/CataloguePage.jsx').then(module=>({default:module.CataloguePage})));
const LoginPage=lazy(()=>import('./views/pages/LoginPage.jsx'));
// the first screen is the sign-in page, so the home page is fetched once the person is in
const HomePage=lazy(()=>import('./views/pages/HomePage.jsx').then(module=>({default:module.HomePage})));
const InstallBanner=lazy(()=>import('./views/components/InstallBanner.jsx'));
const LOADING=<div className="lab-loading" role="status"><p>Loading…</p></div>;

const EQUIPMENT=['module','soft-checklist','hardlab','scrubber'];

export function Page({route}){
 if(route.page==='home')return <HomePage/>;
 if(route.page==='catalogue'||route.page==='hard-checklist')return <CataloguePage inspection={route.page==='hard-checklist'}/>;
 return <EquipmentScreen route={route}/>;
}

// Nobody sees a page before signing in.
export function App(){
 const session=useSession();
 if(session.status==='in')return <SignedIn/>;
 return <Suspense fallback={LOADING}>{session.status==='out'?<LoginPage/>:LOADING}</Suspense>;
}

function SignedIn(){
 const route=useRoute(),access=useSessionAccess(),allowed=canOpen(access,route),{title,breadcrumb}=allowed?describeRoute(route):{title:'Not in your role',breadcrumb:['Not in your role']},shell=useShell(route,title);
 return <AccessContext.Provider value={access}><AppShell route={route} shell={shell} breadcrumb={breadcrumb}>
  <ErrorBoundary key={EQUIPMENT.includes(route.page)?'equipment':route.page}><Suspense fallback={LOADING}>{allowed?<Page route={route}/>:<NoAccessPage/>}</Suspense></ErrorBoundary>
  <Suspense fallback={null}><InstallBanner/></Suspense>
 </AppShell></AccessContext.Provider>;
}
