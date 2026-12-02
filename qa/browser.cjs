const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const root = path.resolve(__dirname, '..');
const evidence = path.resolve(process.env.LIJING_SCREENSHOTS || path.join(__dirname, 'screenshots'));
const results = [];
const urls = [pathToFileURL(path.resolve(process.env.LIJING_OFFLINE_INDEX || path.join(root, 'index.html'))).href];
if (process.env.LIJING_PUBLIC) urls.push(process.env.LIJING_PUBLIC);
const log = message => { results.push(message); console.log(message); };

async function main() {
  assert.ok(fs.existsSync(path.resolve(process.env.LIJING_OFFLINE_INDEX || path.join(root, 'index.html'))), 'Expected the HTML presentation at index.html');
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    for (const [urlIndex, url] of urls.entries()) {
      for (const [width, height] of [[1920,1080], [1280,720]]) {
        const context = await browser.newContext({ viewport: { width,height }, permissions: ['clipboard-read','clipboard-write'] });
        const page = await context.newPage();
        const errors = [];
        const remote = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('requestfailed', request => { if (request.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(request.url() + ' ' + request.failure()?.errorText); });
        page.on('response', response => { if(response.status() >= 400) errors.push(response.url() + ' ' + response.status()); });
        page.on('request', request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
        const shot = (name) => page.screenshot({path:path.join(evidence, width+'-'+name+'.png')});
        const response = await page.goto(url, { waitUntil:'domcontentloaded' });
        assert.ok(!response || response.ok(), 'Could not load '+url+' '+response?.status());
        await page.waitForFunction(() => window.deck?.isReady());
        await page.evaluate(() => document.fonts.ready);
        if (width === 1920) {
          await page.waitForFunction(() => document.getElementById('intro').dataset.phase === 'particles');
          assert.ok(await page.locator('#particles canvas').count());
          await page.waitForTimeout(1350);
          if (!urlIndex) await shot('intro-particles');
          await page.waitForFunction(() => document.querySelector('video').currentTime > 1);
          if (!urlIndex) await shot('intro-video');
          const video = await page.locator('video').evaluate(v => ({ width: v.videoWidth, duration:v.duration, muted:v.muted }));
          assert.ok(video.width >= 1280 && video.muted && video.duration >= 5 && video.duration <= 10, JSON.stringify(video));
          await page.waitForFunction(() => document.getElementById('intro').hidden);
          log((urlIndex?'公开 HTTPS':'离线 file://')+' 1920 开场自动播放：粒子画布 → 无声本地视频（'+video.duration.toFixed(2)+' 秒）→ 标题');
        } else {
          await page.locator('#skip-intro').click();
          await page.waitForFunction(() => document.getElementById('intro').hidden);
        }
        await page.waitForTimeout(950);
        assert.equal(await page.locator('.slides > section').count(), 16);
        assert.equal(await page.locator('.slides aside.notes').count(), 16);
        assert.equal(await page.locator('.slides > section').evaluateAll(sections => sections.reduce((sum, section) => sum + Number(section.dataset.minutes), 0)),45);
        await page.keyboard.press('ArrowRight');
        assert.equal(await page.evaluate(() => deck.getIndices().h), 1);
        await page.keyboard.press('ArrowLeft');
        assert.equal(await page.evaluate(() => deck.getIndices().h), 0);
        await page.mouse.click(width*0.5,height*0.73);
        await page.waitForFunction(() => deck.getIndices().h === 1);
        await page.keyboard.press('ArrowRight');
        assert.equal(await page.evaluate(() => deck.getIndices().h), 1);
        assert.equal(await page.locator('#tool-map .fragment.visible').count(), 1);
        assert.ok(await page.locator('.progress span').evaluate(el=>el.getBoundingClientRect().width > 0));
        for (let i=0;i<16;i++) {
          await page.evaluate(n => { deck.slide(n); const slide=deck.getCurrentSlide(); while (slide.querySelector('.fragment:not(.visible)')) deck.nextFragment(); },i);
          await page.waitForTimeout(320);
          const slide = page.locator('.slides > section.present');
          assert.ok(await slide.locator('h1,h2').first().isVisible());
          const layout = await slide.evaluate(section => {
            const frame=section.getBoundingClientRect();
            const bad=[...section.querySelectorAll('.slide-inner > *,.slide-inner td,.slide-inner button')]
              .filter(el=>!el.matches('[aria-hidden=true], [role=img]') && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden')
              .filter(el=>{const b=el.getBoundingClientRect(); return b.bottom>frame.bottom-45*(frame.width/1440) || b.left<frame.left-1 || b.right>frame.right+1;});
            return bad.map(x=>[x.tagName,x.textContent.trim().slice(0,40)]);
          });
          assert.deepEqual(layout, [], 'Slide '+(i+1)+' exceeds stage bounds');
          if (!urlIndex) await shot(String(i+1).padStart(2,'0'));
        }
        await page.locator('[data-jump="8"]').click();
        await page.waitForFunction(() => deck.getIndices().h === 8);
        const field = page.locator('#prompt-lab textarea').first();
        await field.fill('测试背景：只使用模拟资料');
        await page.keyboard.press('ArrowLeft');
        assert.equal(await page.evaluate(() => deck.getIndices().h),8);
        assert.match(await page.locator('#prompt-output').inputValue(),/只使用模拟资料/);
        await page.locator('#copy-prompt').click();
        const clipboard = await page.evaluate(() => navigator.clipboard.readText());
        assert.match(clipboard,/只使用模拟资料/);
        await page.locator('#reset-prompt').click();
        assert.doesNotMatch(await page.locator('#prompt-output').inputValue(),/只使用模拟资料/);
        await page.locator('#fullscreen').click();
        await page.waitForFunction(() => !!document.fullscreenElement);
        await page.locator('#fullscreen').click();
        await page.waitForFunction(() => !document.fullscreenElement);
        await page.locator('#notes-toggle').click();
        assert.ok(await page.locator('#lecture-notes').isVisible());
        await page.locator('#notes-close').click();
        assert.ok(await page.locator('#lecture-notes').isHidden());
        const resource = page.locator('#closing a').first();
        await page.evaluate(() => deck.slide(15));
        await resource.click();
        await page.waitForURL(url => decodeURI(url.pathname).endsWith('45分钟讲稿.html'));
        assert.match(await page.locator('h1').textContent(), /45 分钟讲稿/);
        assert.deepEqual(errors,[]);
        if (!urlIndex) assert.deepEqual(remote,[]);
        log((urlIndex?'公开 HTTPS':'离线 file://')+' '+width+'×'+height+'：16 页、布局、方向键、鼠标翻页、章节导航、编辑、组合、真实剪贴板、恢复样例、全屏和讲师备注通过');
        await context.close();
      }
    }
    const context = await browser.newContext({ viewport: {width:1280,height:720}, reducedMotion:'reduce', offline:true });
    const page=await context.newPage();
    await page.goto(urls[0]);
    await page.waitForFunction(() => window.deck?.isReady() && document.getElementById('intro').hidden);
    assert.ok(await page.locator('video').evaluate(v=>v.paused && v.currentTime < 0.1));
    log('断网 + 系统减少动态效果：课件直接打开静态标题');
    await context.close();
    fs.writeFileSync(path.join(__dirname,'browser-results.json'),JSON.stringify({browser:browser.version(),results},null,2));
  } finally {
    await browser.close();
  }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });




