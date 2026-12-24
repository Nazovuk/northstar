const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  
  // Desktop Home Full Page
  let page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto('http://localhost:3000');
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: './artifacts/desktop_home_full.png', fullPage: true });
  await page.close();

  // Mobile Home Full Page
  page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('http://localhost:3000');
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: './artifacts/mobile_home_full.png', fullPage: true });
  await page.close();
  
  // Desktop Settings Full Page
  page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto('http://localhost:3000/settings');
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: './artifacts/desktop_settings_full.png', fullPage: true });

  await page.close();
  await browser.close();
})();
