import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath:process.env.CHROME_PATH || undefined, headless:true,
  args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage({viewport:{width:1280,height:820}});
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:1420');
  await page.locator('.cube-canvas canvas').waitFor();
  await page.getByLabel('Tốc độ xoay').fill('5');
  await page.getByRole('button',{name:'CFOP',exact:true}).click();
  const count=page.getByTestId('cross-count');
  assert.equal(await count.innerText(),'4/4');
  assert(await page.getByRole('button',{name:'Cross hoàn thành'}).isDisabled());
  await page.getByLabel('Công thức',{exact:true}).fill("R U M E S F B L D");
  await page.getByRole('button',{name:'Chạy công thức'}).click();
  await page.waitForFunction(()=>document.querySelector('.stats strong').textContent==='9 lượt' && !document.querySelector('.cross-solve').disabled);
  assert.notEqual(await count.innerText(),'4/4');

  // Orbit before solving: color-relative center frame differs from view frame.
  const box=await page.locator('.cube-canvas').boundingBox();
  const x=box.x+box.width/2, y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down({button:'right'});
  await page.mouse.move(x+125,y+80,{steps:8});
  await page.mouse.up({button:'right'});
  await page.getByRole('button',{name:'Giải Cross',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="cross-count"]').textContent==='4/4' && document.querySelector('.cross-solve').textContent.includes('Cross hoàn thành'));
  const moves=await page.locator('.cross-moves .done').count();
  assert(moves>0 && moves<=8);
  assert.equal(await page.locator('.cross-plan-head span').innerText(),moves+'/'+moves+' lượt');
  assert.match(await page.locator('.stats strong').first().innerText(),new RegExp('^'+(9+moves)+' lượt$'));
  assert.equal(await page.locator('.error-toast').count(),0);
  if(process.env.SCREENSHOT_PATH)await page.screenshot({path:process.env.SCREENSHOT_PATH});
  await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
  await page.waitForFunction(n=>document.querySelector('.stats strong').textContent===n+' lượt',8+moves);
  assert.notEqual(await count.innerText(),'4/4');
  assert.equal(await page.locator('.cross-plan').count(),0);
  await page.getByRole('button',{name:'Làm lại',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="cross-count"]').textContent==='4/4');
  // Guided mode: prepare without turning, reject wrong moves, focus the target,
  // execute one step at a time and undo inside the same plan.
  await page.getByRole('button',{name:'Đặt lại',exact:true}).click();
  await page.getByRole('button',{name:'Đặt lại góc nhìn',exact:true}).click();
  await page.getByLabel('Công thức',{exact:true}).fill('F R U');
  await page.getByRole('button',{name:'Chạy công thức'}).click();
  await page.waitForFunction(()=>document.querySelector('.stats strong').textContent==='3 lượt' && !document.querySelector('.guide-start').disabled);
  await page.getByRole('button',{name:'Hướng dẫn từng bước'}).click();
  await page.locator('.guide-symbol').waitFor();
  assert.equal(await page.locator('.stats strong').first().innerText(),'3 lượt');
  await page.getByRole('button',{name:'Nhìn mặt cần xoay'}).click();
  const target=(await page.locator('.guide-symbol').innerText())[0];
  await page.keyboard.press(target==='B'?'R':'B');
  await page.waitForFunction(()=>document.querySelector('.toast')?.textContent.includes('Hãy xoay'));
  assert.equal(await page.locator('.stats strong').first().innerText(),'3 lượt');
  await page.getByRole('button',{name:'Bước tiếp'}).click();
  await page.waitForFunction(()=>document.querySelector('.stats strong').textContent==='4 lượt' && !document.querySelector('.guide-nav .secondary').disabled);
  await page.getByRole('button',{name:'Quay lại',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.stats strong').textContent==='3 lượt' && !document.querySelector('.guide-nav .primary').disabled);
  await page.getByRole('button',{name:'Thoát hướng dẫn'}).click();
  assert.equal(await page.locator('.guide-card').count(),0);
  await page.setViewportSize({width:960,height:640});
  await page.waitForTimeout(250);
  const stage=await page.locator('.stage').boundingBox();
  assert(stage.width>=580 && stage.height>=470,JSON.stringify(stage));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('CFOP UI PASS: current-state solve, slice centers, orbit, optimal move playback, undo/redo, compact layout.');
} finally {
  await browser.close();
}
