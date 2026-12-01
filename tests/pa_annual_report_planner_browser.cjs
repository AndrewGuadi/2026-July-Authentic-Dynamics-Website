const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');

(async () => {
  const baseUrl = process.env.PA_REPORT_BASE_URL || 'http://127.0.0.1:5055';
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    const errors = [];
    const requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push({ method: request.method(), url: request.url() }));
    await page.goto(`${baseUrl}/pa-annual-report-planner`, { waitUntil: 'networkidle' });

    const root = page.locator('[data-pa-report-planner]');
    const currentYear = Number(await root.getAttribute('data-current-year'));
    const futureYear = currentYear + 1;
    const previousYear = currentYear - 1;
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('#report-year').inputValue(), String(currentYear));
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.equal(await page.locator('footer a[href="/pa-annual-report-planner"]').count(), 1);
    await page.locator('#remember-plan').check();
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    await page.locator('#entity-type').selectOption('llc');
    assert.equal(await page.evaluate(() => localStorage.length), 1);
    await page.locator('#clear-plan').click();
    assert.equal(await page.evaluate(() => localStorage.length), 0);

    await page.locator('#entity-type').selectOption('llc');
    await page.locator('#report-year').selectOption(String(futureYear));
    await page.locator('#formation-year').fill(String(currentYear - 1));
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.equal(await page.locator('#plan-deadline').textContent(), `September 30, ${futureYear}`);
    assert.equal(await page.locator('#plan-fee').textContent(), '$7');
    assert.equal(await page.locator('#plan-first-year').textContent(), String(currentYear));
    assert.match(await page.locator('#plan-alerts').textContent(), /reports due in 2027|reports due in/i);

    await page.locator('#not-for-profit').check();
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.match(await page.locator('#plan-fee').textContent(), /\$0/);
    await page.locator('#restricted-professional').check();
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.match(await page.locator('#plan-alerts').textContent(), /Certificate of Annual Registration/);

    await page.locator('#entity-type').selectOption('limited-partnership');
    await page.locator('#report-year').selectOption(String(futureYear));
    await page.locator('#formation-year').fill(String(currentYear));
    await page.locator('#not-for-profit').check();
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.equal(await page.locator('#plan-deadline').textContent(), `December 31, ${futureYear}`);
    assert.match(await page.locator('#plan-fee').textContent(), /\$0/);

    await page.locator('#entity-type').selectOption('llp-lllp');
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.match(await page.locator('#plan-alerts').textContent(), /Certificate of Annual Registration/);

    await page.locator('#entity-type').selectOption('exempt');
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.equal(await page.locator('#plan-state').textContent(), 'Not required');
    assert.equal(await page.locator('#plan-download-actions').isHidden(), true);

    await page.locator('#entity-type').selectOption('unsure');
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.equal(await page.locator('#plan-state').textContent(), 'Confirm with DOS');

    await page.locator('#entity-type').selectOption('llc');
    await page.locator('#report-year').selectOption(String(currentYear));
    await page.locator('#formation-year').fill(String(currentYear));
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.equal(await page.locator('#plan-state').textContent(), 'Not due yet');
    assert.equal(await page.locator('#plan-first-year').textContent(), String(futureYear));

    await page.locator('#entity-type').selectOption('business-corporation');
    await page.locator('#report-year').selectOption(String(previousYear));
    await page.locator('#formation-year').fill('');
    await page.locator('#pa-report-form button[type="submit"]').click();
    assert.match(await page.locator('#plan-state').textContent(), /Past due/);
    assert.equal(await page.locator('#download-calendar').isHidden(), true);

    await page.locator('#entity-type').selectOption('limited-partnership');
    await page.locator('#report-year').selectOption(String(futureYear));
    await page.locator('#formation-year').fill(String(currentYear));
    await page.locator('#pa-report-form button[type="submit"]').click();
    const [calendarDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#download-calendar').click()
    ]);
    const calendarPath = await calendarDownload.path();
    const calendarText = await fs.readFile(calendarPath, 'utf8');
    assert.match(calendarText, new RegExp(`DTSTART;VALUE=DATE:${futureYear}1231`));
    assert.match(calendarText, /TRIGGER:-P30D/);
    assert.match(calendarText, /TRIGGER:-P7D/);
    assert.match(calendarText, /https:\/\/file\.dos\.pa\.gov\//);

    const [checklistDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#download-checklist').click()
    ]);
    assert.match(await fs.readFile(await checklistDownload.path(), 'utf8'), /Pennsylvania Annual Report Preparation Checklist/);

    await page.locator('#remember-plan').check();
    await page.locator('#checklist-progress').scrollIntoViewIfNeeded();
    await page.locator('[data-check-item="business-name"]').check();
    assert.equal(await page.locator('#checklist-progress').textContent(), '1 of 7 details ready');
    assert.equal(await page.evaluate(() => localStorage.length), 1);
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('#entity-type').inputValue(), 'limited-partnership');
    assert.equal(await page.locator('#formation-year').inputValue(), String(currentYear));
    assert.equal(await page.locator('[data-check-item="business-name"]').isChecked(), true);
    assert.equal(await page.locator('#planner-result').isVisible(), true);
    assert.match(await page.locator('#save-status').textContent(), /restored from this device/);
    await page.locator('#clear-plan').click();
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.equal(await page.locator('#planner-result').isHidden(), true);

    for (const viewport of [
      { name: 'iphone', width: 390, height: 844 },
      { name: 'android', width: 360, height: 800 },
      { name: 'narrow', width: 320, height: 720 }
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, viewport.name);
      for (const selector of ['#entity-type', '#report-year', '#formation-year', '#clear-plan']) {
        const box = await page.locator(selector).boundingBox();
        assert.ok(box.height >= 44, `${viewport.name}: ${selector} is ${box.height}px tall`);
      }
      const menu = page.locator('.menu');
      await menu.click();
      assert.equal(await menu.getAttribute('aria-expanded'), 'true');
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    }

    for (const link of await page.locator('a[target="_blank"]').all()) {
      assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
    }
    assert.ok(requests.every(request => request.method === 'GET'), JSON.stringify(requests));
    assert.deepEqual(errors, []);

    const noJs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    await noJs.goto(`${baseUrl}/pa-annual-report-planner`, { waitUntil: 'networkidle' });
    assert.equal(await noJs.locator('.pa-report-noscript').isVisible(), true);
    assert.equal(await noJs.locator('.pa-report-noscript a[href="https://file.dos.pa.gov/"]').isVisible(), true);
    await noJs.close();

    console.log('PA annual report planner browser checks passed: deadline paths, downloads, opt-in local save/restore, navigation, no-JS fallback and responsive layout.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
