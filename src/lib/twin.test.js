import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./twin.js";
import { interpret, initial } from "./assistant.js";
const sku="Cola 600ml";
const item=(depot,stock)=>({depot,sku,stock,lead:3,safety:10,unitCost:20,demand:Array(14).fill(10),lots:[{qty:stock,expires:30,date:"2030-01-01"}]});
const network=[item("Dwarka",0),item("Gurugram",190),item("Noida",20)];
const current={...initial,depot:"Dwarka",sku};
test("typed and spoken commands",()=>{
  for(const q of ["Dwarka cola demand up twenty percent","द्वारका कोला मांग २० प्रतिशत बढ़े","Demand 20% badhe","मागणी 20 टक्के वाढली"])
    assert.equal(interpret(q,network,current).lift,20);
  assert.equal(interpret("सप्लायर तीन दिन लेट",network,current).delay,3);
  assert.equal(interpret("budget ₹10,000",network,current).budget,10000);
  assert.equal(interpret("transfer band",network,current).moves,false);
  assert.equal(interpret("order 500 now please",network,current).budget,null);
  assert.equal(interpret("unknown",network,current),null);
});
test("reserve, no duplicate allocation and stock conservation",()=>{
  for(const budget of [0,30,500,10000]){
    const {nodes,selected}=simulate(network,sku,"Dwarka",{budget});
    assert.ok(selected.spent<=budget);
    assert.equal(nodes[2].received+selected.received,nodes[1].out);
    assert.ok(nodes[1].out<=40);
    for(const n of nodes) {
      let balance=n.stock-n.out+n.received;
      for(const d of n.days) {
        balance+=(d.day===n.arrival?n.purchase:0)-d.expired-d.demand+d.short;
        assert.equal(d.closing,balance);
        assert.ok(balance>=0);
      }
    }
  }
});
test("eligible batches move earliest first, expiry and late suppliers",()=>{
  const donor=item("Gurugram",210);
  donor.lots=[{qty:180,expires:32},{qty:20,expires:21},{qty:10,expires:1}];
  const {routes,nodes,selected}=simulate([network[0],donor],sku,"Dwarka",{delay:14});
  assert.deepEqual(routes.map(r=>r.units),[20,30]);
  assert.equal(nodes[1].expired,10);
  assert.equal(selected.purchase,0);
  assert.equal(selected.short,90);
});

import { converse } from "./conversation.js";
test("Vendor Twin recalculates the scenario before a second reply and limits history",async()=>{
  const calls=[];
  const mock=async turn=>{
    calls.push(turn);
    return turn.previous?{answer:"नई मांग 168 यूनिट है।",scenario:null,followups:[]}:
      {scenario:{...current,lift:20}};
  };
  const answer=await converse(mock,{inventory:network,asOf:"2025-10-08"},current,"hi","20% बढ़े तो?",Array(9).fill({question:"q",answer:"a"}));
  assert.equal(calls.length,2);
  assert.equal(calls[0].history.length,6);
  assert.equal(calls[1].previous.selected.units,140);
  assert.equal(calls[1].facts.selected.units,168);
  assert.equal(answer.next.lift,20);
  assert.equal(current.lift,0);
});
