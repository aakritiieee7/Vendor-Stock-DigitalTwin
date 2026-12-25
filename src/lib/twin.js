import { TRANSFER_COST_PER_UNIT as fee } from "../data/sampleData.js";

const total = values => values.reduce((a,b) => a+b,0);
const oldest = (a,b) => a.expires-b.expires;
const daily = (item,lift) => item.demand.map(d => Math.round(d*(1+lift/100)));

// Reserve a full fortnight plus the safety buffer before offering surplus.
// Conservative rule: only ship lots that stay usable throughout the scenario.
export function simulate(inventory, sku, target, { lift=0, delay=0, budget=null, moves=true } = {}) {
  const nodes = inventory.filter(i=>i.sku===sku).map(i=>{
    const focus = i.depot===target;
    const demand = daily(i,focus ? lift : 0);
    const lots = i.lots.map(l=>({...l})).sort(oldest);
    const usable = total(lots.filter(l=>l.expires>14).map(l=>l.qty));
    const reserve = total(demand)+i.safety;
    return {...i,focus,demand,lots,reserve,free:Math.max(0,usable-reserve),
      need:Math.max(0,reserve-i.stock),arrival:i.lead+(focus ? delay : 0),
      incoming:[],out:0,spent:0};
  });
  const routes = [];
  const donors = nodes.flatMap(n=>n.lots.filter(l=>l.expires>14 && n.free).map(l=>({n,l})))
    .sort((a,b)=>oldest(a.l,b.l));
  const buyers = nodes.filter(n=>n.need).sort((a,b)=>a.stock/Math.max(a.reserve,1)-b.stock/Math.max(b.reserve,1));
  const remaining = n => n.focus && budget!=null ? Math.max(0,budget-n.spent) : Infinity;
  if (moves) for (const buyer of buyers) {
    for (const {n,l} of donors) {
      if (n===buyer || fee>=buyer.unitCost) continue;
      const units = Math.min(buyer.need,n.free,l.qty,Math.floor((remaining(buyer)+1e-8)/fee));
      if (!units) continue;
      buyer.incoming.push({...l,qty:units});
      buyer.need-=units;
      buyer.spent+=units*fee;
      n.free-=units;
      n.out+=units;
      l.qty-=units;
      routes.push({id:JSON.stringify([sku,n.depot,buyer.depot,routes.length]),sku,from:n.depot,to:buyer.depot,
        units,batch:"Expires "+l.date,poReplaced:units*buyer.unitCost});
    }
  }
  for (const n of nodes) {
    const lots = [...n.lots,...n.incoming].sort(oldest);
    n.received = total(n.incoming.map(l=>l.qty));
    // Estimate pre-arrival unmet units and expiry before sizing the purchase.
    function replay(purchase) {
      const stock = lots.map(l=>({...l}));
      return n.demand.map((demand,i)=>{
        const day = i+1;
        let expired=0, left=demand;
        if (day===n.arrival) stock.push({qty:purchase,expires:Infinity});
        for (const lot of stock) {
          if (lot.expires<=day) { expired+=lot.qty; lot.qty=0; }
          const sold = Math.min(lot.qty,left);
          left-=sold;
          lot.qty-=sold;
        }
        return {day,demand,expired,short:left,closing:total(stock.map(l=>l.qty))};
      });
    }
    const unfilled = replay(0);
    const needed = total(unfilled.filter(d=>d.day>=n.arrival).map(d=>d.short))+
      Math.max(0,n.safety-unfilled.at(-1).closing);
    n.purchase = n.arrival>14 ? 0 : Math.min(needed,Math.floor((remaining(n)+1e-8)/n.unitCost));
    n.spent = Math.round((n.spent+n.purchase*n.unitCost)*100)/100;
    n.days = replay(n.purchase);
    n.short = total(n.days.map(d=>d.short));
    n.expired = total(n.days.map(d=>d.expired));
    n.units = total(n.demand);
    n.fill = n.units ? 100*(1-n.short/n.units) : 100;
  }
  return { nodes, routes, selected:nodes.find(n=>n.focus) };
}

export function suggestions(inventory=[]) {
  return [...new Set(inventory.map(i=>i.sku))].flatMap(s=>simulate(inventory,s,null).routes);
}
