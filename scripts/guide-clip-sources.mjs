// Prints every Guide line that needs a recording as JSON: [{key, text}]
import {clipSources} from '../src/services/guide-audio.jsx';
console.log(JSON.stringify(clipSources(),null,1));
