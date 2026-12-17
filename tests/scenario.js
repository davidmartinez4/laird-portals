const { chromium, devices } = require('playwright');
const path=require('url').pathToFileURL(require('path').join(__dirname,'..','Prospecting_Portal.html')).href;
const out=[]; const ok=(c,m)=>out.push((c?'PASS ':'FAIL ')+m);
const closeF=async pg=>{ if(await pg.isVisible('#ficha:not(.closed) [data-close]')) await pg.click('#ficha [data-close]'); };
const tab=async(pg,v)=>{ if(await pg.isVisible('#ficha:not(.closed) [data-close]')) await pg.click('#ficha [data-close]'); await pg.click(`.tabs [data-view=${v}]`); };
const metric=async(pg,k)=>+(await pg.locator(`[data-v]:not([hidden]) .metric:has(.k:text-is("${k}")) .v`).textContent());
(async()=>{
 const browser=await chromium.launch();
 for(const [label,opts] of [['desktop',{viewport:{width:1366,height:900}}],['mobile',devices['iPhone 13']]]){
 const ctx=await browser.newContext(opts); const pg=await ctx.newPage();
 const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('dialog',d=>d.accept());
 await pg.route('mailto:*',r=>r.abort()).catch(()=>{});
 await pg.goto(path);
 ok(await pg.locator('.row').count()===10, label+': seed shows 10 demo contacts');
 ok(await pg.isVisible('text=2 follow-up(s) from previous days'), label+': previous-day pending noted on Hoy');
 if(label==='desktop') await pg.screenshot({path:require('path').join(__dirname,'out','p-hoy-desktop.png'),fullPage:true});
 // ---- SCENARIO ----
 await pg.click('#demoEmpty'); await pg.click('#demoEmpty');
 ok(await pg.isVisible('h1:text("Upload the batch")'), label+': empty -> carga');
 await pg.click('#csvSample');
 ok((await pg.locator('table.pv tbody tr').count())===11, label+': preview 11 rows');
 ok(await pg.isVisible('text=Duplicate of row 1 (same email)'), label+': duplicate flagged');
 ok((await pg.textContent('#saveBatch')).includes('Save 10'), label+': 10 to save (dup excluded)');
 // correct a row: blank a company -> invalid
 await pg.fill('[data-cell] >> nth=16', ''); await pg.locator('[data-cell] >> nth=16').dispatchEvent('change');
 ok((await pg.textContent('#saveBatch')).includes('Save 9') && await pg.isVisible('.pill.err:text("Missing company")'), label+': invalid row blocks, honest count');
 ok(await pg.isVisible('text=1 short'), label+': shows missing vs goal');
 await pg.fill('[data-cell] >> nth=16', 'Coral Marine Fabrication (DEMO)'); await pg.locator('[data-cell] >> nth=16').dispatchEvent('change');
 if(label==='desktop') await pg.screenshot({path:require('path').join(__dirname,'out','p-carga.png'),fullPage:true}); else ok(await pg.evaluate(()=>innerWidth)===390, label+': carga keeps phone width');
 await pg.click('#saveBatch'); await pg.waitForSelector('text=Batch saved: 10');
 await tab(pg,'hoy');
 ok(await pg.locator('.row').count()===10, label+': batch of 10 on Hoy');
 await pg.click('.row >> nth=0');
 ok(await pg.isVisible('#ficha:not(.closed) >> text=Take contact'), label+': ficha opens with Tomar');
 await pg.click('[data-claim]'); await pg.waitForSelector('[data-release]');
 // conflict: another seller (simulate other tab writing)
 await pg.click('[data-log]');
 await pg.click('label.tile:has(input[value=reception_email])');
 ok(await pg.isVisible('#emailTo'), label+': reception email field appears');
 await pg.fill('#emailTo','');
 await pg.click('#saveLog');
 ok(await pg.getAttribute('#emailTo','aria-invalid')==='true', label+': email required');
 await pg.fill('#emailTo','compras@bayfront-demo.example.com');
 // simulate save failure first
 await pg.check('#demoFail').catch(async()=>{ await pg.evaluate(()=>{const c=document.getElementById('demoFail'); c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true}));}); });
 await pg.click('#saveLog'); await pg.waitForSelector('text=Not saved.');
 ok(await pg.inputValue('#emailTo')==='compras@bayfront-demo.example.com' && await pg.isChecked('input[value=reception_email]'), label+': failed save keeps form data');
 ok(await metric(pg,'Calls logged')===0, label+': failed save not counted');
 await pg.click('#saveLog'); await pg.waitForSelector('.saved');
 ok(await pg.isVisible('text=Call logged'), label+': confirmation after save');
 await pg.click('[data-nextc]');
 ok((await pg.textContent('#fTitle')).includes('Coral Marine'), label+': Siguiente contacto opens next');
 await tab(pg,'actividad');
 ok(await metric(pg,'Calls logged')===1, label+': activity 1 call');
 ok(await metric(pg,'Contacts worked')===1, label+': 1 worked');
 ok(await metric(pg,'Contacts reached')===0, label+': 0 reached');
 ok(await metric(pg,'Emails sent')===0, label+': 0 emails');
 ok((await pg.textContent('#pendingEmails')).startsWith('1 '), label+': 1 pending email');
 ok(await pg.isVisible('td:has-text("Front desk asked for an email")'), label+': timeline shows reception outcome');
 // confirm send
 await pg.click('[data-jump] >> text=Bayfront');
 ok(await pg.isVisible('text=Email pending to'), label+': email confirm box');
 await pg.click('[data-sent]'); await pg.waitForSelector('text=Email confirmed');
 await tab(pg,'actividad');
 ok(await metric(pg,'Emails sent')===1, label+': emails counter up');
 ok(await metric(pg,'Calls logged')===1 && await metric(pg,'Contacts worked')===1, label+': call still counted, 1 worked');
 ok((await pg.textContent('#pendingEmails')).startsWith('0 '), label+': pending email cleared');
 ok(await pg.locator('table.act tbody tr').count()===3, label+': 3 rows (claim, call, email)');
 // second call to same person -> worked stays 1
 await pg.click('[data-jump] >> text=Bayfront >> nth=0');
 await pg.click('[data-log]'); await pg.click('label.tile:has(input[value=spoke])'); await pg.click('#saveLog'); await pg.waitForSelector('.saved');
 await tab(pg,'actividad');
 ok(await metric(pg,'Calls logged')===2 && await metric(pg,'Contacts worked')===1 && await metric(pg,'Contacts reached')===1, label+': 2 calls + 1 email same person = 1 worked, now 1 reached');
 await pg.selectOption('#aChan','email'); ok(await pg.locator('table.act tbody tr').count()===1, label+': channel filter');
 await pg.selectOption('#aChan',''); await pg.selectOption('#aSeller','luis'); ok(await pg.isVisible('text=No activity for'), label+': seller filter');
 await pg.selectOption('#aSeller','');
 if(label==='desktop') await pg.screenshot({path:require('path').join(__dirname,'out','p-actividad.png'),fullPage:true});
 // conflict: Luis tries to take a contact Ana took
 await tab(pg,'hoy');
 await pg.selectOption('#meSel','luis');
 await closeF(pg); await pg.click('[data-filter=assigned]'); ok(await pg.locator('.row').count()===1, label+': Asignados filter');
 await pg.click('.row >> nth=0');
 ok(await pg.isVisible('text=Taken by Ana R. (demo)') && !(await pg.$('[data-log]')), label+': other seller cannot log');
 // race: both see free, Ana claims in storage first
 await closeF(pg); await pg.click('[data-filter=free]'); await pg.click('.row >> nth=0');
 await pg.evaluate(()=>{ const k='team_prospecting_demo_v1'; const d=JSON.parse(localStorage.getItem(k)); const id=Object.values(d.contacts).find(c=>!c.assignedTo && c.batchDate===new Date().toISOString().slice(0,10)||!c.assignedTo).id; });
 const fid=await pg.getAttribute('[data-claim]','data-claim');
 await pg.evaluate(id=>{ const k='team_prospecting_demo_v1'; const d=JSON.parse(localStorage.getItem(k)); d.contacts[id].assignedTo='carla'; localStorage.setItem(k,JSON.stringify(d)); }, fid);
 await pg.click('[data-claim]'); await pg.waitForTimeout(400);
 ok(await pg.isVisible('#toast:text("Carla T. (demo) already took this contact.")'), label+': claim race resolved -> taken message');
 // referral fields
 await pg.selectOption('#meSel','ana'); await closeF(pg); await pg.click('[data-filter=free]'); await pg.click('.row >> nth=0'); await pg.click('[data-claim]'); await pg.waitForSelector('[data-log]');
 await pg.click('[data-log]'); await pg.click('label.tile:has(input[value=referred])');
 ok(await pg.isVisible('#refName') && await pg.isVisible('#refPhone'), label+': referral fields');
 await pg.click('#saveLog'); ok(await pg.getAttribute('#refName','aria-invalid')==='true', label+': referral name required');
 await pg.fill('#refName','Jorge Díaz'); await pg.click('#saveLog'); await pg.waitForSelector('.saved');
 if(label==='mobile') await pg.screenshot({path:require('path').join(__dirname,'out','p-ficha-mobile.png')});
 ok(await pg.isVisible('text=Jorge Díaz'), label+': referral in history');
 // previous-day section: after empty reset none; reset demo
 await closeF(pg); await pg.click('#demoReset'); await pg.click('#demoReset'); await tab(pg,'actividad');
 ok(await pg.locator('h2:text("Open follow-ups from previous days") + p + .list .row').count()===2, label+': previous-day pending separate');
 await pg.fill('#aDate', await pg.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}));
 await pg.locator('#aDate').dispatchEvent('change');
 ok(await pg.locator('table.act tbody tr').count()===2, label+': change date shows yesterday');
 ok(await pg.evaluate(()=>window.innerWidth===document.documentElement.clientWidth && document.documentElement.scrollWidth<=window.innerWidth+1), label+': no page overflow');
 ok(errs.length===0, label+': no JS errors '+errs.join('|'));
 await ctx.close(); }
 await browser.close();
 console.log(out.join('\n')); console.log(out.filter(x=>x.startsWith('FAIL')).length+' failures of '+out.length);
})().catch(e=>{console.log(out.join('\n'));console.error(e.message.split('\n').slice(0,6).join('\n'));process.exit(1)});
