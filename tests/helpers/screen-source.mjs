// The code that runs the Soft Services vacuum pages: the screen itself and the service that mounts the screens.
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(`../../src/${path}`,import.meta.url),'utf8');
export const appSource=()=>read('views/equipment/screens/vacuum-screen.jsx')+read('services/screens.service.jsx');
// The vacuum page's markup (one source for the screen).
export const vacuumMarkup=()=>read('views/equipment/screens/vacuum-markup.html');
