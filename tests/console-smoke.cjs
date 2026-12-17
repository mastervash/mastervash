// With Playwright installed: node tests/console-smoke.cjs [URL]
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = process.argv[2] || pathToFileURL(path.resolve(__dirname, '../docs/index.html')).href;

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || undefined});
  try {
    for (const width of [1100, 360, 320]) {
      const page = await browser.newPage({viewport: {width, height: 900}});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url);
      const output = page.locator('#output');
      const input = page.getByLabel('Command', {exact: true});
      const run = async (command, expected) => {
        await input.fill(command);
        await input.press('Enter');
        assert.match(await output.innerText(), expected);
      };
      assert.equal(await page.locator('.hero').evaluate(img => img.complete && img.naturalWidth), 880);
      assert.equal(await page.getByRole('navigation').getByRole('button').count(), 4);
      if (process.env.SHOTS) await page.screenshot({path: path.join(process.env.SHOTS, `night-shift-console-${width}.png`), fullPage: true});
      await run('help', /Try: open wvtt/);
      await run('ls', /wvtt \/ rtkdash \/ ez-macro \/ precolab/);
      await run('  OPEN   WVTT ', /optional rules scripts/);
      assert.equal(await output.getByRole('link').getAttribute('href'), 'https://github.com/mastervash/wvtt');
      for (const [label, repo] of [['rtkdash','rtk-dashboard'], ['EZ Macro','ez-macro'], ['PrecoLab','precolab']]) {
        await page.getByRole('button', {name: new RegExp(label)}).press('Enter');
        assert.equal(await output.getByRole('link', {name: `View ${label} source`}).getAttribute('href'), `https://github.com/mastervash/${repo}`);
        assert.equal(await output.evaluate(el => el === document.activeElement), true);
        if (label === 'rtkdash') assert.equal(await output.getByRole('link', {name: 'Tour the dashboard'}).getAttribute('href'), 'https://mastervash.github.io/rtk-dashboard/');
      }
      await page.getByRole('button', {name: 'Stack', exact: true}).click();
      assert.match(await output.innerText(), /Proxmox/);
      await run('<img src=x onerror=alert(1)>', /Unknown command/);
      assert.equal(await output.locator('img').count(), 0);
      await page.getByRole('button', {name: 'Clear', exact: true}).click();
      assert.match(await output.innerText(), /Console cleared/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
      assert.deepEqual(errors, []);
      await page.close();
    }
    const noJS = await browser.newPage({javaScriptEnabled: false});
    await noJS.goto(url);
    assert.equal(await noJS.getByRole('navigation').getByRole('link').count(), 4);
    assert.equal(await noJS.getByRole('button', {name: 'Run', exact: true}).count(), 0);
    console.log('Console passed desktop, 360px, 320px, keyboard, input handling, and no-JS checks.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
