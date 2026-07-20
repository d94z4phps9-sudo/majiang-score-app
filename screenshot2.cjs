const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const outDir = 'C:/Users/Lenovo/Desktop/DF_screenshots';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    defaultViewport: { width: 1920, height: 1080 },
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  console.log('Loading page...');
  await page.goto('https://www.datafountain.cn/special/BDSSF2024', { waitUntil: 'networkidle2', timeout: 60000 });
  await page.waitForSelector('.navbar__nav', { timeout: 10000 });
  await sleep(3000);

  const navItems = await page.$$('.navbar__nav-item');
  console.log(`Found ${navItems.length} tabs`);

  for (let i = 0; i < navItems.length; i++) {
    const items = await page.$$('.navbar__nav-item');
    const linkText = await page.evaluate(el => {
      const a = el.querySelector('a');
      return a ? a.textContent.trim() : '';
    }, items[i]);

    if (!linkText) continue;
    console.log(`Clicking tab ${i+1}: ${linkText}`);
    
    await items[i].click();
    await sleep(3000);

    const filepath = path.join(outDir, `${String(i+1).padStart(2,'0')}-${linkText}.png`);
    await page.screenshot({ path: filepath, fullPage: true });
    
    // Verify
    if (fs.existsSync(filepath)) {
      const stat = fs.statSync(filepath);
      console.log(`OK: ${filepath} (${(stat.size/1024).toFixed(0)}KB)`);
    } else {
      console.log(`FAIL: ${filepath} not found!`);
    }
  }

  await browser.close();
  console.log('Done');
})();
