// Gemeinsame Handgriffe der Tests: zwischen Bereichen wechseln und die Einstellungen der GirlyApp öffnen
const zu=async p=>{if(await p.locator('.seite').count())await p.click('.seite [data-zu]')};
const tab=async(p,k)=>{await zu(p);await p.click(`nav [data-k=${k}]`)};
const einst=async p=>{if(await p.locator('.seite').count())return;await p.click('nav [data-k=mehr]');if(await p.locator('[data-act=allgemein]').count())await p.click('[data-act=allgemein]')};
const E=async(p,a)=>{await einst(p);await p.click(`${await p.locator('.seite').count()?'.seite ':''}[data-act=${a}]`)};
module.exports={zu,tab,einst,E};
