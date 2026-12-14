// The composition root: the controllers pick the route, the models describe it, and a view draws the result. The app is open to everyone: there is no sign-in.
import {lazy,Suspense} from 'react';
import {useRoute} from './controllers/router.controller.jsx';
import {useShell} from './controllers/shell.controller.jsx';
import {describeRoute} from './models/route.model.jsx';
import {AppShell} from './views/layout/AppShell.jsx';
import {ErrorBoundary} from './views/components/ErrorBoundary.jsx';

// the equipment screens, with the guide and their 3D engines, download only when an equipment page opens
const EquipmentScreen=lazy(()=>import('./views/screens/EquipmentScreen.jsx'));
const CataloguePage=lazy(()=>import('./views/pages/CataloguePage.jsx').then(module=>({default:module.CataloguePage})));
const HomePage=lazy(()=>import('./views/pages/HomePage.jsx').then(module=>({default:module.HomePage})));
const InstallBanner=lazy(()=>import('./views/components/InstallBanner.jsx'));
const LOADING=<div className="lab-loading" role="status"><p>Loading…</p></div>;

const EQUIPMENT=['module','soft-checklist','hardlab','scrubber'];

export function Page({route}){
 if(route.page==='home')return <HomePage/>;
 if(route.page==='catalogue'||route.page==='hard-checklist')return <CataloguePage inspection={route.page==='hard-checklist'}/>;
 return <EquipmentScreen route={route}/>;
}

export function App(){
 const route=useRoute(),{title,breadcrumb}=describeRoute(route),shell=useShell(route,title);
 return <AppShell route={route} shell={shell} breadcrumb={breadcrumb}>
  <ErrorBoundary key={EQUIPMENT.includes(route.page)?'equipment':route.page}><Suspense fallback={LOADING}><Page route={route}/></Suspense></ErrorBoundary>
  <Suspense fallback={null}><InstallBanner/></Suspense>
 </AppShell>;
}
