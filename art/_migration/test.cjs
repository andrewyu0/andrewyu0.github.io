// Usage with Playwright and Chrome installed:
// node art/_migration/test.cjs http://127.0.0.1:8793 pages|deep|interactions|home [screenshot-directory]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const inventory = require('../inventory.json');
const [, , origin, suite, output] = process.argv;
const groups = inventory.groups;
const pages = groups.flatMap(g => [g, ...g.galleries]);
const galleries = groups.flatMap(g => g.galleries);
const path = item => (inventory.base + item.sourcePath.slice(1)).replace(/\/?$/, '/');
const expectedNav = pages.map(p => [path(p), p.label]);
const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const errors = [];
const results = {};

async function ready(page) {
  await page.waitForSelector('body.ready');
  await page.evaluate(() => document.fonts.ready);
}

async function checkImages(page) {
  let bytes = 0;
  for (const g of galleries) {
    for (const w of g.works) {
      const reply = await page.request.get(origin + inventory.base + w.file);
      assert.equal(reply.status(), 200, w.file);
      assert.match(reply.headers()['content-type'], /^image\/webp/);
      const data = await reply.body();
      assert.equal(crypto.createHash('sha256').update(data).digest('hex'), w.sha256, w.file);
      bytes += data.length;
      await reply.dispose();
    }
  }
  results.imageBytes = bytes;
  console.log('Verified image bytes', bytes);
}

async function checkPages(page, device) {
  const mobile = device === 'mobile';
  let images = 0;
  for (const item of pages) {
    const name = item.sourcePath.slice(1) || 'root';
    const res = await page.goto(origin + path(item), {waitUntil: 'domcontentloaded'});
    assert.equal(res.status(), 200);
    await ready(page);
    assert.equal(await page.title(), item.title);
    assert.deepEqual(await page.locator('nav a').evaluateAll(links =>
      links.map(a => [a.pathname, a.textContent])), expectedNav);
    assert.equal(await page.locator('h1 a').getAttribute('href'), inventory.base);
    assert.equal(await page.locator('nav [aria-current]').getAttribute('href'), path(item));
    assert.equal(await page.locator('.menu').isVisible(), mobile);
    assert.equal(await page.locator('.tagline').isVisible(), true);
    if (mobile) {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      await page.locator('.menu').tap();
      assert.equal(await page.locator('nav a:visible').count(), pages.length);
      await page.locator('.menu').tap();
      assert.equal(await page.locator('nav').isVisible(), false);
    } else {
      for (const folder of await page.locator('.folder').all()) {
        await folder.hover();
        await folder.locator('.submenu').waitFor({state: 'visible'});
      }
      await page.mouse.move(800,0);
    }
    const slides = await page.locator('main > *').evaluateAll(async nodes => {
      await Promise.all(nodes.map(node => {
        const img = node.querySelector('img');
        img.loading = 'eager';
        return img.decode();
      }));
      return nodes.map(node => {
        const img = node.querySelector('img');
        const box = el => {
          const {x,y,width,height} = el.getBoundingClientRect();
          return [x,y,width,height];
        };
        return {
          file: img.getAttribute('src'), alt: img.alt, width: img.naturalWidth, height: img.naturalHeight,
          id: node.id, title: node.querySelector('.title')?.textContent,
          html: node.querySelector('.description')?.innerHTML, label: node.querySelector('.label')?.textContent,
          href: node.pathname, image: box(img), caption: box(node.querySelector('.label, figcaption'))
        };
      });
    });
    const works = item.works || item.galleries.map(g => g.works[0]);
    assert.equal(slides.length, works.length);
    for (const [i, w] of works.entries()) {
      const s = slides[i];
      assert.equal(s.file, inventory.base + w.file);
      assert.equal(s.width, w.width);
      assert.equal(s.height, w.height);
      assert.equal(s.alt, item.works ? w.alt : item.galleries[i].cover.alt);
      if (item.works) {
        images++;
        assert.equal(s.id, w.slug);
        assert.equal(s.title, w.title);
        assert.equal(s.html, w.captionHtml);
        assert.ok(Math.abs(s.image[mobile ? 2 : 3] - (mobile ? 390 : 500)) < 1);
        assert.ok(Math.abs(s.image[1] + s.image[3] - s.caption[1]) < 1);
        if (i) {
          const prev = slides[i-1];
          const box = mobile ? prev.caption : prev.image;
          const gap = mobile ? s.image[1] - box[1] - box[3] : s.image[0] - box[0] - box[2];
          assert.ok(Math.abs(gap - (mobile ? 20 : 15)) < 1);
        }
      } else {
        assert.equal(s.href, path(item.galleries[i]));
        assert.equal(s.label, item.galleries[i].cover.label);
        assert.deepEqual(s.image, [0,0,sizes[device].width,sizes[device].height]);
      }
    }
    if (output) {
      fs.writeFileSync(output + '/' + device + '-' + name + '.json', JSON.stringify(slides));
      await page.screenshot({path: output + '/' + device + '-' + name + '.png'});
    }
    if (!item.works) {
      for (const g of item.galleries) {
        assert.equal(await page.locator('.cover.active').getAttribute('href'), path(g));
        await page.keyboard.press('ArrowRight');
      }
      assert.equal(await page.locator('.cover.active').getAttribute('href'), path(item.galleries[0]));
    } else if (!mobile) {
      await page.locator('.expand').first().click();
      await page.locator('dialog[open] img').evaluate(img => img.decode());
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('dialog img').getAttribute('alt'), works[1].alt);
      await page.keyboard.press('Escape');
      await page.locator('dialog').waitFor({state:'hidden'});
      await page.keyboard.press('ArrowLeft');
      for (const [i,w] of works.entries()) {
        if (i) await page.keyboard.press('ArrowRight');
        assert.equal(await page.locator('figure.active').getAttribute('id'), w.slug);
        assert.equal(new URL(page.url()).pathname, path(item) + w.slug + '/');
      }
      await page.locator('.previous').click();
      assert.equal(await page.locator('figure.active').getAttribute('id'), works.at(-2).slug);
    } else {
      await page.locator('figure').last().scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => window.scrollY > 0));
    }
    console.log(device, name, slides.length, 'OK');
  }
  results[device] = {pages: pages.length, images, covers: galleries.length};
}

async function checkDeep(page, device) {
  let links = 0;
  for (const g of galleries) {
    for (const w of g.works) {
      const url = origin + path(g) + w.slug + '/';
      const res = await page.goto(url, {waitUntil: 'commit'});
      assert.equal(res.status(), 200);
      await page.waitForSelector('figure.active[id="' + w.slug + '"]');
      await ready(page);
      const img = page.locator('figure.active img');
      await img.evaluate(el => el.decode());
      assert.equal(await img.getAttribute('src'), inventory.base + w.file);
      assert.equal(page.url(), url);
      const box = await img.boundingBox();
      assert.ok(box.x < sizes[device].width && box.x + box.width > 0 &&
        box.y < sizes[device].height && box.y + box.height > 0, url + ' ' + JSON.stringify(box));
      links++;
    }
    console.log(device, path(g), g.works.length, 'deep links OK');
  }
  results[device] = {links};
}

async function checkInteractions(page, device) {
  const mobile = device === 'mobile';
  await page.goto(origin + inventory.base);
  await ready(page);
  const active = page.locator('.cover.active');
  await page.waitForFunction(() => document.querySelector('.cover.active')?.pathname === '/art/sketches/');
  if (mobile) {
    const client = await page.context().newCDPSession(page);
    for (const [type,x] of [['touchStart',325],['touchMove',200],['touchMove',50],['touchEnd',0]]) {
      await client.send('Input.dispatchTouchEvent', {type, touchPoints: x ? [{x,y:400}] : []});
    }
  } else {
    await page.locator('.next').click();
  }
  assert.equal(await active.getAttribute('href'), '/art/watercolor-etc/');
  await active.click();
  await ready(page);
  assert.equal(new URL(page.url()).pathname, '/art/watercolor-etc/');
  for (const item of pages) {
    const link = page.locator('nav a[href="' + path(item) + '"]');
    if (mobile) {
      await page.locator('.menu').tap();
      await link.tap();
    } else {
      if (item.works) {
        const folder = groups.find(g => g.galleries.includes(item));
        await page.locator('nav a[href="' + path(folder) + '"]').hover();
      }
      await link.click();
    }
    await ready(page);
    assert.equal(new URL(page.url()).pathname, path(item));
    assert.equal(await page.title(), item.title);
    console.log(device, path(item), 'menu OK');
  }
  await page.locator('h1 a').click();
  await ready(page);
  assert.equal(page.url(), origin + inventory.base);
  results[device] = {navigation: pages.length, autoplay: true, cover: true, logo: true};
}

async function checkHome(page, device) {
  for (let i = 0; i < 2; i++) {
    const res = await page.goto(origin + '/', {waitUntil:'domcontentloaded'});
    assert.equal(res.status(), 200);
    const links = page.locator('a[href="/art/"]');
    assert.equal(await links.count(), 2);
    assert.equal(await page.locator('a[href*="andrewyu.art"]').count(), 0);
    await links.nth(i).click();
    await ready(page);
    assert.equal(page.url(), origin + '/art/');
    await page.locator('.cover.active img').evaluate(img => img.decode());
  }
  results[device] = {homepageLinks: 2};
}

async function main() {
  assert.ok(['pages','deep','interactions','home'].includes(suite));
  if (output) fs.mkdirSync(output, {recursive: true});
  const browser = await chromium.launch({channel: 'chrome'});
  for (const [device,viewport] of Object.entries(sizes)) {
    const page = await browser.newPage({viewport, isMobile: device === 'mobile',
      hasTouch: device === 'mobile', reducedMotion: suite === 'interactions' ? 'no-preference' : 'reduce'});
    page.on('pageerror', err => errors.push(err.message));
    page.on('response', r => {
      if (new URL(r.url()).pathname.startsWith('/art/') && r.status() >= 400)
        errors.push([r.status(), r.url()]);
    });
    page.on('request', r => {
      if (suite !== 'home' && new URL(r.url()).origin !== origin) errors.push(r.url());
    });
    if (suite === 'pages') {
      await checkPages(page, device);
      if (device === 'desktop') await checkImages(page);
    }
    if (suite === 'deep') await checkDeep(page, device);
    if (suite === 'interactions') await checkInteractions(page, device);
    if (suite === 'home') await checkHome(page, device);
    await page.close();
  }
  console.log(JSON.stringify({origin, suite, results, errors}));
  assert.deepEqual(errors, []);
  await browser.close();
}
main().catch(error => { console.error(error, errors); process.exit(1); });
