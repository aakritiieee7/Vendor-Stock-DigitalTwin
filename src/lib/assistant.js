export const languages = {
  en:["English","en-IN"], hi:["हिन्दी","hi-IN"], mix:["Hinglish","hi-IN"], mr:["मराठी","mr-IN"],
  ta:["தமிழ்","ta-IN"], te:["తెలుగు","te-IN"], bn:["বাংলা","bn-IN"], gu:["ગુજરાતી","gu-IN"]
};
export const initial = {lift:0,delay:0,budget:null,moves:true};
const aliases = {
  dwarka:["द्वारका","द्वारिका"], noida:["नोएडा","नोयडा"], gurugram:["gurgaon","गुड़गांव","गुरुग्राम","गुड़गाँव"],
  cola:["कोला","coke"], water:["pani","paani","पानी","पाणी"], soap:["साबुन","साबण"],
  namkeen:["नमकीन","snacks"], noodles:["नूडल्स","नूडल"], handwash:["hand wash","हैंड वॉश","हैंडवॉश"]
};
function match(text, value) {
  const name = value.toLowerCase();
  return [name, ...name.split(/\s+/).filter(w=>w.length>=4 && !/\d/.test(w))]
    .some(word=>[word,...(aliases[word]||[])].some(x=>text.includes(x)));
}
const words = {one:1,two:2,three:3,four:4,five:5,ten:10,twenty:20,thirty:30,forty:40,fifty:50,
  एक:1,दो:2,तीन:3,चार:4,पांच:5,दस:10,बीस:20,वीस:20,तीस:30,पचास:50,do:2,teen:3,bees:20};
export function interpret(input, inventory, current) {
  const text = input.toLowerCase().replace(/[०-९]/g,d=>String("०१२३४५६७८९".indexOf(d))).replace(/,/g,"")
    .replace(/[\p{L}\p{M}]+/gu,w=>Object.hasOwn(words,w)?String(words[w]):w)
    .replace(/(\d+)\s*(?:thousand|hazaar|hazar|हजार|हज़ार|k\b)/g,(_,n)=>String(+n*1000));
  if (/reset|रीसेट|पहले जैसा|पूर्ववत/.test(text)) return {...current,...initial};
  const matches = key=>[...new Set(inventory.map(i=>i[key]))].filter(name=>match(text,name));
  const depots=matches("depot"), products=matches("sku");
  if (depots.length>1 || products.length>1) return null;
  const next={...current, depot:depots[0]||current.depot, sku:products[0]||current.sku};
  if(!inventory.some(i=>i.depot===next.depot && i.sku===next.sku)) return null;
  let found=depots.length+products.length;
  const lift=text.match(/(-?\d+)\s*(?:%|percent|per cent|प्रतिशत|परसेंट|टक्के)/);
  const delay=text.match(/(\d+)\s*(?:days?|din|दिन|दिवस)/);
  const money=text.match(/(?:budget|बजट|बजेट|₹|rs\.?)[^\d]{0,18}(\d+)/) || text.match(/(\d+)\s*(?:rupees|रुपये|रुपए)/);
  if(lift) { next.lift=Number(lift[1])*(/drop|less|decrease|कम|घट|kami|कमी|kam\b/.test(text)?-1:1); found++; }
  if(delay && /delay|late|supplier|देरी|लेट|उशीर|सप्लायर|deri/.test(text)) { next.delay=+delay[1]; found++; }
  if(money) {
    const increment=/increase.*budget|budget.*(by|more|extra|badha|बढ़ा|वाढवा)|बजट.*बढ़ा|बजेट.*वाढवा/.test(text);
    if(increment && current.budget==null) return null;
    next.budget=(increment?current.budget:0)+Number(money[1]);
    found++;
  }
  if(/without transfer|no transfer|transfer off|बिना ट्रांसफर|ट्रांसफर बंद|transfer band|transfer nako|ट्रान्सफर बंद/.test(text)) { next.moves=false; found++; }
  else if(/enable transfer|with transfer|transfer on|ट्रांसफर चालू|transfer chalu|ट्रान्सफर चालू/.test(text)) {next.moves=true;found++;}
  if(next.delay>14 || next.lift < -50 || next.lift>100 || next.budget>10000000) return null;
  return found || /why|kyu|क्यों|का आहे|stock|shortage|inventory|order|transfer|cost|demand|कितन|स्टॉक|मांग|मागणी|किती|भाव|कमी|ऑर्डर/.test(text) ? next : null;
}

export function reply(n,lang) {
  const {depot,sku,stock,received,purchase,units,short,out} = n;
  const cost=Math.round(n.spent);
  const lead = depot+" · "+sku+". ";
  const first=n.days.find(d=>d.short)?.day;
  const early=first<n.arrival;
  const lines={
    en:[`Stock is ${stock} against ${units} expected sales over 14 days.`,`Bring in ${received} units.`,`Send ${out} units.`,`Buy ${purchase} units.`,`Total cost ₹${cost}.`,`Short by ${short} units starting day ${first}.`,`The supplier needs ${n.arrival} days.`,"All demand covered."],
    mix:[`Abhi ${stock} units hain. 14 din ki demand ${units} hai.`,`${received} units mangao.`,`${out} units bhejo.`,`${purchase} units kharido.`,`Kharcha ${cost} rupaye.`,`Day ${first} se shortage shuru hogi. Total ${short} units kam hain.`,`Supplier ko ${n.arrival} din lagenge.`,"Poori demand cover ho jayegi."],
    hi:[`अभी ${stock} यूनिट हैं। 14 दिनों की मांग ${units} है।`,`${received} यूनिट मंगाएँ।`,`${out} यूनिट भेजें।`,`${purchase} यूनिट खरीदें।`,`खर्च ${cost} रुपये।`,`दिन ${first} से कमी शुरू होगी। कुल ${short} यूनिट कम हैं।`,`सप्लायर को ${n.arrival} दिन लगेंगे।`,"सारी मांग पूरी हो जाएगी।"],
    mr:[`सध्या ${stock} युनिट आहेत. 14 दिवसांची मागणी ${units} आहे.`,`${received} युनिट मागवा.`,`${out} युनिट पाठवा.`,`${purchase} युनिट खरेदी करा.`,`खर्च ${cost} रुपये.`,`दिवस ${first} पासून एकूण ${short} युनिटची तूट असेल.`,`पुरवठादाराला ${n.arrival} दिवस लागतील.`,"सर्व मागणी पूर्ण होईल."]
  }[["en","mix","hi","mr"].includes(lang)?lang:"en"];
  return lead+[lines[0],received&&lines[1],out&&lines[2],purchase&&lines[3],lines[4],short?lines[5]:lines[7],early&&lines[6]].filter(Boolean).join(" ");
}
