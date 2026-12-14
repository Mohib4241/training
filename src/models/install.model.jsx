// Model: the "Install app" popup. Pure (no browser, no React). The app is this website installed to the home screen.

/** 'android' | 'ios' | 'desktop'. iPadOS 13+ says "Macintosh", so a touch screen on a Mac user agent is an iPad. */
export function detectPlatform(userAgent,maxTouchPoints=0){
 const ua=String(userAgent||'');
 if(/\b(iPhone|iPad|iPod)\b/.test(ua))return 'ios';
 if(/\bAndroid\b/i.test(ua))return 'android';
 if(/\bMacintosh\b/.test(ua)&&maxTouchPoints>1)return 'ios';
 return 'desktop';
}

export const INSTALL_SNOOZE_DAYS=14;
/**
 * The small "Install app" popup. Pure. Chrome and Edge give a real install button (canPrompt);
 * iPhone and iPad Safari give none, so the popup shows the Share steps instead. Never inside an already installed app, and not again for 14 days after "Not now".
 */
export function installBanner({platform='desktop',canPrompt=false,installed=false,dismissedAt=0,now=0}={}){
 const snoozed=Number(dismissedAt)>0&&now-Number(dismissedAt)<INSTALL_SNOOZE_DAYS*864e5;
 if(installed||snoozed)return {show:false,mode:'none'};
 if(canPrompt)return {show:true,mode:'prompt'};
 if(platform==='ios')return {show:true,mode:'ios'};
 return {show:false,mode:'none'};
}
