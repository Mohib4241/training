import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './App.jsx';
import {initLook} from './views/look/look.jsx';
import {registerInstallSupport} from './services/pwa.service.jsx';
import {startSession} from './controllers/auth.controller.jsx';
import './views/styles/styles.css';
import './views/styles/react.css';
import './views/styles/home.css';
// the sign-in page is a lazy chunk too, so its styles load here as well
import './views/login/login.css';
initLook();
registerInstallSupport();
startSession();
createRoot(document.getElementById('root')).render(<StrictMode><App/></StrictMode>);
