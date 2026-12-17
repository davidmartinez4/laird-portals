const { chromium, devices } = require('playwright');
const path=require('url').pathToFileURL(require('path').join(__dirname,'..','Prospecting_Portal.html')).href;
const out=[]; const ok=(c,m)=>out.push((c?'PASS ':'FAIL ')+m);
const EN=/\b(the|and|with|your|you|Call|Email|Take|Next|Save|Batch|Today|Activity|Upload|Contact|contacts?|Unclaimed|Assigned|pending|overdue|follow|logged|worked|reached|sent|Outcome|Front desk|Referred|Not a fit|Spoke|Choose|Enter|Invalid|row|Remove|Include|Preview|Source|Owner|Date|Channel|Time|Company|Name|Title|Phone|Taken|Yours|Release|History|None|short|loaded|daily goal)\b/;
const leftovers=async(pg)=>pg.evaluate((src)=>{const re=new RegExp(src); const out=[]; const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT); let n;
  while((n=w.nextNode())){ if(n.nodeType===3){ const p=n.parentElement; if(!p||p.closest('script,style,[hidden],.lang,code,.brand')||p.offsetParent===null) continue; const v=n.nodeValue.trim(); if(v&&re.test(v)&&!/DEMO\)|@|example\.com/.test(v)) out.push(v);} else for(const a of ['placeholder','aria-label','data-th']){ const v=n.getAttribute&&n.getAttribute(a); if(v&&re.test(v)&&!/^(company|name|title|phoneDirect|phoneMain|email|territory|source) fila/.test(v)) out.push('@'+v);} }
  return [...new Set(out)]; }, EN.source);
const metric=async(pg,k)=>+(await pg.locator(`[data-v]:not([hidden]) .metric:has(.k:text-is("${k}")) .v`).textContent());
(async()=>{
 const b=await chromium.launch();
 for(const [label,opts] of [['desktop',{viewport:{width:1366,height:900}}],['mobile',devices['iPhone 13']]]){
 const ctx=await b.newContext(opts); const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
 const dialogs=[]; pg.on('dialog',d=>{dialogs.push(d.message()); d.accept();});
 await pg.goto(path);
 const closeF=async()=>{ if(await pg.isVisible('#ficha:not(.closed) [data-close]')) await pg.click('#ficha [data-close]'); };
 const tab=async v=>{ await closeF(); await pg.click(`.tabs [data-view=${v}]`); };
 await pg.click('[data-lang=es]');
 ok(await pg.getAttribute('html','lang')==='es' && await pg.isVisible('.tabs >> text=Hoy'), label+': switched to ES');
 let L=await leftovers(pg); ok(L.length===0, label+': Hoy no English '+JSON.stringify(L));
 await pg.click('#demoEmpty'); await pg.click('#demoEmpty'); ok(true,'');
 L=await leftovers(pg); ok(L.length===0, label+': Carga empty no English '+JSON.stringify(L));
 await pg.click('#csvSample'); ok(await pg.isVisible('text=Duplicado de la fila 1 (mismo correo)'), label+': dup flag ES');
 L=await leftovers(pg); ok(L.length===0, label+': preview no English '+JSON.stringify(L));
 await pg.click('#saveBatch'); await pg.waitForSelector('text=Lote guardado: 10');
 await tab('hoy'); await pg.click('.row >> nth=0'); await pg.click('[data-claim]'); await pg.waitForSelector('[data-release]');
 ok((await pg.textContent('#toast')).includes('Ya es tuyo'), label+': toast ES');
 await pg.click('[data-log]'); await pg.click('label.tile:has(input[value=reception_email])');
 L=await leftovers(pg); ok(L.length===0, label+': log form no English '+JSON.stringify(L));
 await pg.fill('#emailTo','compras@bayfront-demo.example.com'); await pg.click('#saveLog'); await pg.waitForSelector('.saved');
 ok(await pg.isVisible('text=Llamada registrada') && await pg.isVisible('text=Próximo paso: Enviar correo · hoy'), label+': saved panel ES');
 L=await leftovers(pg); ok(L.length===0, label+': saved+email box no English '+JSON.stringify(L));
 await pg.click('[data-nextc]');
 await tab('actividad');
 ok(await metric(pg,'Llamadas registradas')===1 && await metric(pg,'Contactos trabajados')===1 && await metric(pg,'Contactos logrados')===0 && await metric(pg,'Correos enviados')===0, label+': scenario metrics ES');
 ok((await pg.textContent('#pendingEmails')).includes('1 correo(s) pendiente(s)'), label+': 1 pending ES');
 L=await leftovers(pg); ok(L.length===0, label+': activity no English '+JSON.stringify(L));
 await pg.click('[data-jump] >> text=Bayfront >> nth=0'); await pg.click('[data-sent]'); await pg.waitForSelector('text=Correo confirmado');
 await tab('actividad'); ok(await metric(pg,'Correos enviados')===1 && await metric(pg,'Llamadas registradas')===1, label+': email confirmed ES');
 await tab('spec'); L=await leftovers(pg); ok(L.length===0, label+': spec no English '+JSON.stringify(L));
 // switch back to EN without reload
 await pg.click('[data-lang=en]');
 ok(await pg.isVisible('h1:text("What the shared version needs")') && await pg.getAttribute('html','lang')==='en', label+': back to EN');
 await tab('actividad'); ok(await metric(pg,'Calls logged')===1, label+': EN metrics after toggle');
 // persistence
 await pg.click('[data-lang=es]'); await pg.reload(); ok(await pg.isVisible('.tabs >> text=Actividad'), label+': ES persists on reload');
 if(label==='mobile') await pg.screenshot({path:require('path').join(__dirname,'out','es-mobile.png')});
 ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 && innerWidth===document.documentElement.clientWidth), label+': no overflow');
 ok(errs.length===0, label+': no JS errors '+errs.join('|'));
 await ctx.close(); }
 await b.close(); console.log(out.join('\n')); console.log(out.filter(x=>x.startsWith('FAIL')).length+' failures of '+out.length);
})().catch(e=>{console.log(out.join('\n'));console.error(e.message.split('\n').slice(0,5).join('\n'));});
