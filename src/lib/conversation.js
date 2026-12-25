import { simulate } from "./twin.js";

function summary(n) {
  const {depot,sku,stock,received,out,purchase,spent,arrival,short,expired,units,safety,unitCost}=n;
  return {depot,sku,stock,received,out,purchase,spent,arrival,short,expired,units,safety,unitCost,
    fillPercent:+n.fill.toFixed(1),firstShortageDay:n.days.find(d=>d.short)?.day??null};
}

export function facts(inventory, settings, asOf) {
  const {sku,depot}=settings;
  const {selected,nodes,routes}=simulate(inventory,sku,depot,settings);
  const base=simulate(inventory,sku,depot,{moves:false}).selected;
  return {asOf,scenario:settings,selected:summary(selected),days:selected.days,
    demandFactors:selected.impact?.effects,network:nodes.slice(0,12).map(summary),
    routes:routes.slice(0,16),base:summary(base)};
}

export async function converse(send, plan, settings, language, question, history) {
  const {inventory,asOf}=plan;
  const catalog=inventory.map(i=>[i.depot,i.sku]);
  const current=[settings.depot,settings.sku];
  const body={question,language,scenario:settings,history:history.slice(-6).map(({question,answer})=>({question,answer})),
    catalog:[current,...catalog.filter(([d,s])=>d!==settings.depot||s!==settings.sku)].slice(0,150),
    facts:facts(inventory,settings,asOf)};
  let result=await send(body);
  const next=result.scenario??settings;
  if(result.scenario) {
    if(!body.catalog.some(([d,s])=>d===next.depot&&s===next.sku)) throw Error("Unknown depot or product.");
    result=await send({...body,scenario:next,previous:body.facts,facts:facts(inventory,next,asOf)});
  }
  return {...result, next};
}
