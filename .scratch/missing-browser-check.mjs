import {launch,INSTALL} from './missing-browser/tools/layout-probe/browser.mjs';
try { await launch(message=>{throw Error(message)}); throw Error('missing browser was accepted'); }
catch(cause) {
  if(!(cause instanceof Error)||!cause.message.includes('pinned Chromium headless shell 1243 missing')||!cause.message.includes(INSTALL))throw cause;
  console.error(cause.message);process.exitCode=3;
}
