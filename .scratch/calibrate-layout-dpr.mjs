import { launch, resolveChromiumfish } from '../tools/browser.mjs';
console.log('launcher',resolveChromiumfish(message=>{throw Error(message)}));
const browser=await launch(message=>{throw Error(message)});
try {
  for(const dpr of [1,2,3]) {
    const page=await browser.newPage({viewport:{width:288,height:320},deviceScaleFactor:dpr});
    await page.goto('about:blank');
    console.log(JSON.stringify({requested:dpr,observed:await page.evaluate('({dpr:devicePixelRatio,width:innerWidth,height:innerHeight,media:[1,2,3].map(d=>matchMedia(`(resolution: ${d}dppx)`).matches)})')}));
    await page.close();
  }
} finally { await browser.close(); }
