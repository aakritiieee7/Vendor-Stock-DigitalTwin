import { api } from "../../api/client";
import { converse } from "../../lib/conversation";
import { useState, useEffect, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import { ResponsiveContainer, ComposedChart, Line, Bar, XAxis,YAxis,Tooltip,CartesianGrid,Legend } from "recharts";
import { simulate } from "../../lib/twin";
import { initial, languages, interpret, reply } from "../../lib/assistant";
import { num, inr } from "../../lib/format";

const examples = {
 en:["Demand up 20%","Supplier delayed 3 days","Budget ₹10000","Without transfers","Reset"],
 hi:["मांग 20% बढ़े","सप्लायर 3 दिन लेट","बजट 10000","बिना ट्रांसफर","रीसेट"],
 mix:["Demand 20% badhe","Supplier 3 din late","Budget ₹10000","Transfer band","Reset"],
 mr:["मागणी 20 टक्के वाढली","3 दिवस उशीर","बजेट 10000","ट्रान्सफर बंद","पूर्ववत"]
};
const placeholders={en:"Try “Dwarka cola, demand up 20%”",hi:"जैसे “द्वारका में कोला की मांग 20% बढ़े”",mix:"Dwarka mein cola ki demand 20% badhe?",mr:"द्वारका मध्ये कोलाची मागणी 20 टक्के वाढली तर?"};
const starters={
  en:["Why am I running short?","Compare transfers with buying","What should I do first?"],
  hi:["स्टॉक कम क्यों है?","ट्रांसफर से क्या फायदा होगा?","पहले क्या खरीदूँ?"],
  mix:["Stock kam kyun hai?","Transfer se kitna fayda hai?","Pehle kya karun?"],
  mr:["साठा कमी का आहे?","माल कुठून आणू?","आधी काय करू?"],
  ta:["இருப்பு ஏன் குறைவாக உள்ளது?","எங்கிருந்து பொருட்களைப் பெறலாம்?"],
  te:["స్టాక్ ఎందుకు తక్కువగా ఉంది?","మొదట ఏం చేయాలి?"],
  bn:["স্টক কম কেন?","আগে কী কিনব?"],
  gu:["સ્ટોક કેમ ઓછો છે?","પહેલા શું ખરીદવું?"]
};
const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition;

export default function Twin() {
  const {plan}=useOutletContext();
  if(!plan.inventory?.length) return <p>Upload a current inventory snapshot to simulate your depots.</p>;
  return <Simulator key={plan.id} plan={plan} />;
}

function Simulator({plan}) {
  const {inventory}=plan;
  const first=inventory.find(i=>i.depot==="Dwarka" && i.sku==="Cola 600ml")||inventory[0];
  const [settings,set]=useState({...initial,sku:first.sku,depot:first.depot});
  const [lang,language]=useState("en");
  const [question,type]=useState("");
  const [notice,notify]=useState("");
  const [history,remember]=useState([]);
  const [active,showAnswer]=useState(false);
  const [pending,wait]=useState("");
  const [provider,setProvider]=useState("Gemini");
  const [mode,modeSet]=useState("checking");
  const [problem,report]=useState("");
  const busy=Boolean(pending);
  const mounted=useRef(true);
  const thread=useRef(null);
  const composer=useRef(null);
  useEffect(()=>{
    const log=thread.current;
    if(log) log.scrollTop=log.scrollHeight;
  },[history,pending,active,settings,lang]);
  const last=active?history.at(-1):null;
  async function checkAI(explicit=false){
    try {
      const status=await api.assistantStatus();
      setProvider(status.provider==="openai"?"OpenAI":"Gemini");
      if(!explicit && !plan.demo && status.provider==="gemini") {report("Private plan. AI sends inventory context to Google. Free-tier inputs may be used for product improvement."); modeSet("local");return;}
      modeSet(!status.configured?"local":!status.allowed?"login":"ai");
    } catch { modeSet("local"); }
  }
  useEffect(()=>{mounted.current=true;checkAI();return ()=>{mounted.current=false;};},[]);
  const [listening,listen]=useState(false);
  const [speaking,speak]=useState(false);
  const mic=useRef(null);
  const {sku,depot,lift,delay,budget,moves}=settings;
  const {nodes,routes,selected:n}=simulate(inventory,sku,depot,settings);
  const base=simulate(inventory,sku,depot,{...initial,moves:false}).selected;
  const answer=last?.answer||reply(n,lang);
  const depots=[...new Set(inventory.map(i=>i.depot))];
  const products=inventory.filter(i=>i.depot===depot);
  const speech=window.speechSynthesis;
  function stop() { speech?.cancel(); speak(false); }
  function change(patch) {
    stop(); notify(""); showAnswer(false);
    set(s=>({...s,...patch}));
  }
  function read(text) {
    if(!speech || !window.SpeechSynthesisUtterance) return notify("Spoken replies are unavailable in this browser.");
    stop();
    const line=new SpeechSynthesisUtterance(text);
    line.lang=lang==="mix"?"en-IN":languages[lang][1];
    line.onstart=()=>speak(true);
    line.onend=()=>speak(false);
    line.onerror=e=>{speak(false);if(!["canceled","interrupted"].includes(e.error))notify("No voice available for this language. You can still read the answer.");};
    speech.speak(line);
  }
  async function ask(raw, aloud=false) {
    const input=raw.trim();
    if(!input || busy) return;
    stop(); notify(""); type("");
    let next, text, followups=[], source="Quick command";
    if(mode==="ai") {
      wait(input);
      try {
        const result=await converse(api.chat,plan,settings,lang,input,history);
        if(!mounted.current) return;
        next=result.next; text=result.answer; followups=result.followups; source="AI";
        report("");
      } catch(e) {
        if(!mounted.current) return;
        report(e.message); modeSet("offline");
      } finally { if(mounted.current) wait(""); }
    }
    if(!next) {
      next=interpret(input,inventory,settings);
      if(!next) {type(input);return notify("Try a percentage, delay in days, or budget. "+(placeholders[lang]||placeholders.en));}
      text=reply(simulate(inventory,next.sku,next.depot,next).selected,lang);
    }
    set(next); type(""); showAnswer(true);
    remember(turns=>[...turns,{question:input,answer:text,followups,source,language:lang}].slice(-12));
    if(aloud) read(text);
    else requestAnimationFrame(()=>composer.current?.focus({preventScroll:true}));
  }
  function record() {
    if(mic.current) {mic.current.stop();return;}
    if(!Recognition) return notify("Voice input is unavailable here. Try Chrome or type below.");
    stop();notify("");
    const r=new Recognition();
    r.lang=languages[lang][1]; r.interimResults=false;
    r.onresult=e=>{const text=e.results[0][0].transcript; type(text);ask(text,true);};
    r.onerror=e=>notify(e.error==="not-allowed"?"Microphone access was declined. Type a question instead.":"I couldn’t hear that. Retry or type below.");
    r.onend=()=>{mic.current=null;listen(false);};
    try {r.start();mic.current=r;listen(true);} catch {notify("Microphone unavailable. Type a question below.");}
  }
  useEffect(()=>()=>{if(mic.current){mic.current.onresult=null;mic.current.abort();}speech?.cancel();},[]);
  const audioButton=<button type="button" className="dab-audio" disabled={listening||busy} onClick={()=>speaking?stop():read(answer)}>{speaking?"Stop audio":"Read aloud"}</button>;
  const table=n.days.map((d,i)=>({...d,base:base.days[i].closing}));
  return <section className="stack-md twin">
    <div className="twin-hero">
      <img src="/vendor-twin.png" alt="Vendor Twin, a carton-shaped warehouse assistant in a hard hat" className={listening||speaking||busy?"active":""} />
      <div className="stack-sm">
        <div className="row-between wrap"><div><h2>Ask Vendor Twin</h2><span className="small">{busy?"Checking your scenario…":mode==="ai"?"AI chat · "+provider:mode==="checking"?"Connecting…":"Quick commands · AI offline"}</span></div>
          <div className="row wrap">
            {history.length>0 && <button type="button" className="dab-link" disabled={busy||listening} onClick={()=>{stop();remember([]);showAnswer(false);notify("");type("");}}>Clear chat</button>}
          <select aria-label="Assistant language" value={lang} disabled={listening||busy} onChange={e=>{change({}); language(e.target.value);type("");}}>
            {Object.entries(languages).map(([key,[label]])=><option key={key} value={key}>{label}</option>)}
          </select>
          </div>
        </div>
        <div className="dab-thread" role="log" aria-label="Conversation with Vendor Twin" aria-live="polite" ref={thread}>
          {history.map((turn,i)=><div className="dab-turn" key={i}>
            <p className="dab-message mine"><span>You</span>{turn.question}</p>
            <div className="dab-message theirs" lang={languages[turn.language][1]}>
              <span>Vendor Twin · {turn.source}</span>{turn.answer}
              {i===history.length-1 && active && !busy && audioButton}
            </div>
          </div>)}
          {busy ? <div className="dab-turn">
            <p className="dab-message mine"><span>You</span>{pending}</p>
            <p className="dab-message theirs"><span>Vendor Twin</span>Checking your scenario…</p>
          </div> : !active && <div className="dab-message theirs" lang={languages[lang][1]}>
            <span>Vendor Twin · Current scenario</span>{answer}{audioButton}
          </div>}
        </div>
        <form className="twin-form" onSubmit={e=>{e.preventDefault();ask(question);}}>
          <button type="button" className="talk" disabled={busy} onClick={record} aria-pressed={listening}>
            <svg width="18" height="20" viewBox="0 0 20 22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="7" y="1" width="6" height="12" rx="3"/><path d="M3 9a7 7 0 0 0 14 0M10 16v5m-4 0h8"/></svg>{listening?"Stop":"Talk"}</button>
          <input ref={composer} aria-label="Ask Vendor Twin" value={question} onChange={e=>type(e.target.value)} maxLength={700} placeholder={placeholders[lang]||starters[lang][0]} disabled={listening||busy}/>
          <button className="ask" disabled={listening || busy || !question.trim()}>Ask →</button>
        </form>
        <div className="row wrap">{(mode==="ai" ? (last?.followups?.length ? last.followups : starters[lang]) : examples[lang]||examples.en).map(q=><button key={q} className="suggest" disabled={listening||busy} onClick={()=>ask(q)}>{q}</button>)}</div>
        {mode==="ai" && <div className="small">Questions, recent turns and a stock summary go to {provider}. {provider==="Gemini" && "Free-tier data may be used by Google to improve products."} <button className="dab-link" disabled={busy||listening} onClick={()=>modeSet("local")}>Use quick commands</button></div>}
        {mode!=="ai" && mode!=="checking" && <div className="small">{problem || (mode==="login"?"Sign in for AI chat.":"Built-in scenario commands available.")} <button className="dab-link" onClick={()=>checkAI(true)} disabled={busy||listening}>Reconnect AI</button></div>}
        <div className="small" role="status">{listening?"Listening…":notice || (Recognition?"Talk uses your browser’s speech service. Audio may be processed online.":"Voice input unavailable in this browser. Type or use the prompts.")}</div>
      </div>
    </div>
    <div className="card card-lg stack-sm">
      <h2>Scenario controls</h2>
      <fieldset disabled={listening||busy} className="twin-fields">
        <label>Depot<select value={depot} onChange={e=>{const d=e.target.value;change({depot:d,sku:inventory.find(i=>i.depot===d&&i.sku===sku)?.sku||inventory.find(i=>i.depot===d).sku});}}>{depots.map(d=><option key={d}>{d}</option>)}</select></label>
        <label>Product<select value={sku} onChange={e=>change({sku:e.target.value})}>{products.map(i=><option key={i.sku}>{i.sku}</option>)}</select></label>
        <label>Budget for this SKU (₹)<input type="number" min="0" max="10000000" value={budget??""} placeholder="Unlimited" onChange={e=>change({budget:e.target.value===""?null:Math.min(1e7,Math.max(0,Math.floor(+e.target.value)))})}/></label>
        <label>Demand {lift>0?"+":""}{lift}%<input type="range" min="-50" max="100" value={lift} onChange={e=>change({lift:+e.target.value})}/></label>
        <label>Delay +{delay} days<input type="range" min="0" max="14" value={delay} onChange={e=>change({delay:+e.target.value})}/></label>
        <label className="row"><input type="checkbox" checked={moves} onChange={e=>change({moves:e.target.checked})}/>Transfer first</label>
      </fieldset>
    </div>
    <div className="grid-auto-200">{[["Cash needed",inr(n.spent),inr(base.spent)],["Unfilled units",num(n.short),num(base.short)],["Demand met",n.fill.toFixed(1)+"%",base.fill.toFixed(1)+"%"],["Expired units",num(n.expired),num(base.expired)]].map(([title,val,old])=><div className="card card-lg" key={title}><div className="muted small">{title}</div><div className="big-number">{val}</div><div className="small muted">Base · {old}</div></div>)}</div>
    <div className="card card-lg stack-sm">
      <h2>14-day inventory · {depot}</h2>
      <p className="muted small">Base uses original demand, no transfer, no delay and unlimited spending. Scenario controls apply to the selected depot and product.</p>
      <div style={{height:245}}><ResponsiveContainer width="100%" height="100%"><ComposedChart data={table}>
        <CartesianGrid vertical={false} stroke="#dce8e6"/><XAxis dataKey="day" tickFormatter={v=>"D"+v}/><YAxis/><Tooltip/><Legend/>
        <Bar dataKey="short" name="Unfilled" fill="#e4815b"/><Line dataKey="base" name="Base stock" stroke="#899e9c" strokeDasharray="5 4" dot={false}/>
        <Line dataKey="closing" name="Scenario stock" stroke="#147669" strokeWidth={3}/>
      </ComposedChart></ResponsiveContainer></div>
      <p>{n.received?num(n.received)+" units arrive by transfer on day 1. ":""}{n.purchase?num(n.purchase)+" new units arrive on day "+n.arrival+".":n.arrival>14?"Supplier delivery falls beyond this window.":"No new purchase within this plan."} {n.short>0 && "First shortage on day "+n.days.find(d=>d.short).day+"."}</p>
      <details><summary>Daily stock ledger</summary><div className="table-wrap"><table className="table"><thead><tr>{["Day","Demand","Received","Expired","Unfilled","Closing"].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{table.map(d=><tr key={d.day}><td>{d.day}</td><td>{d.demand}</td><td>{(d.day===1?n.received:0)+(d.day===n.arrival?n.purchase:0)}</td><td>{d.expired}</td><td>{d.short}</td><td>{d.closing}</td></tr>)}</tbody></table></div></details>
    </div>
    <div className="card card-lg stack-sm">
      <h2>Depot network · {sku}</h2>
      <div className="grid-auto-240">{nodes.map(item=><button key={item.depot} disabled={listening||busy} className="twin-node" aria-pressed={item.focus} onClick={()=>change({depot:item.depot})}>
        <strong>{item.depot}</strong><span>{num(item.stock)} on hand · {num(item.units)} demand</span><span>{num(item.received)} in · {num(item.out)} out · {num(item.purchase)} to buy</span></button>)}</div>
      {routes.length===0?<p>No eligible transfers in this scenario.</p>:routes.map(r=><div className="row-between wrap" key={r.id}><strong>{r.from} → {r.to}</strong><span>{num(r.units)} units · {r.batch}</span></div>)}
      <p className="small muted">Simulation only. No purchases or transfers are submitted. Each retailer balance is treated as one lot. Donors keep 14 days of demand plus safety stock. Eligible transfers cost ₹0.60 per unit and arrive before day 1 sales. New purchases are assumed to last through day 14.</p>
    </div>
  </section>;
}
