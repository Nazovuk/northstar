import puppeteer from 'puppeteer';

(async () => {
  let hasErrors = false;
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log('CONSOLE ERROR:', msg.text());
      hasErrors = true;
    }
  });

  page.on('pageerror', err => {
    console.log('PAGE ERROR:', err.toString());
    hasErrors = true;
  });

  console.log('Navigating to production URL...');
  await page.goto('https://northstar-omega-two.vercel.app/', { waitUntil: 'networkidle0' });

  // Wait a little extra to catch post-hydration issues
  await new Promise(r => setTimeout(r, 2000));

  console.log('Checking for Structured Intelligence...');
  const textExists = await page.evaluate(() => {
    return document.body.innerText.includes('Yapılandırılmış İstihbarat');
  });
  console.log('Structured Intelligence Text Found:', textExists);

  await browser.close();

  if (hasErrors) {
    process.exit(1);
  } else {
    console.log('NO CONSOLE ERRORS');
    process.exit(0);
  }
})();
