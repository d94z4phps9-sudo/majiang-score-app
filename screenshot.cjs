const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const desktop = 'C:\Users\Lenovo\Desktop\DF截图';
if (!fs.existsSync(desktop)) fs.mkdirSync(desktop);

const URL = 'https://www.datafountain.cn/special/BDSSF2024';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    defaultViewport: { width: 1920, height: 1080 },
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();

  console.log('Loading page...');
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await page.waitForSelector('.navbar__nav', { timeout: 10000 });
  await sleep(2000);

  // Get all tab links
  const tabInfo = await page.evaluate(() => {
    const links = document.querySelectorAll('.navbar__nav-link');
    return Array.from(links).map(l => l.textContent.trim());
  });
  console.log('Tabs found:', tabInfo);

  const navItems = await page.$$('.navbar__nav-item');
  console.log(`Total nav items: ${navItems.length}`);

  for (let i = 0; i < navItems.length; i++) {
    const items = await page.$$('.navbar__nav-item');
    if (i >= items.length) break;

    const linkText = await page.evaluate(el => {
      const a = el.querySelector('a');
      return a ? a.textContent.trim() : '';
    }, items[i]);

    if (!linkText) continue;
    console.log(`\nClicking: ${linkText}...`);

    await items[i].click();
    await sleep(3000);

    const filename = `${String(i + 1).padStart(2, '0')}-${linkText}.png`;
    const filepath = path.join(desktop, filename);

    await page.screenshot({
      path: filepath,
      fullPage: true
    });
    console.log(`Saved: ${filename}`);
  }

  await browser.close();
  console.log('\nDone! Files in:', desktop);
})();
