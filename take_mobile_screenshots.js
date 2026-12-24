const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  
  await page.goto('http://localhost:3000');
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: './artifacts/mobile_home.png' });

  await page.goto('http://localhost:3000/settings');
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: './artifacts/mobile_settings.png' });

  await page.goto('http://localhost:3000/sources');
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: './artifacts/mobile_sources.png' });

  await page.goto('http://localhost:3000/archive');
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: './artifacts/mobile_archive.png' });

  await browser.close();
})();
