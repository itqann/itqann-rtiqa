import test from "node:test";
import assert from "node:assert/strict";
import { ITEMS, STATION, WORLD_LIMIT, createState, collect, canSolve, solve, points, move, restore } from "../src/core/mission.js";

const at = (state, position) => ({...state,position:{x:position.x,z:position.z}});
const filled = () => ITEMS.reduce((state,item)=>collect(at(state,item),item.id),createState());

test("a new training state is independent and has no rewards",()=>{
  const a=createState(),b=createState();a.inventory.push("notebook");assert.deepEqual(b.inventory,[]);assert.equal(points(b),0);
});
test("unknown and distant items are rejected",()=>{
  const s=createState();assert.equal(collect(s,"invalid"),s);assert.equal(collect(s,ITEMS[0].id),s);
});
test("pickup within radius counts once and is immutable",()=>{
  const s=at(createState(),ITEMS[0]), next=collect(s,ITEMS[0].id);
  assert.deepEqual(s.inventory,[]);assert.deepEqual(next.inventory,[ITEMS[0].id]);assert.equal(collect(next,ITEMS[0].id),next);assert.equal(points(next),25);
});
test("a challenge cannot be solved without the complete inventory",()=>{
  const s=at(createState(),STATION);assert.equal(canSolve(s),false);assert.equal(solve(s,"closed-circuit"),s);
});
test("a challenge cannot be solved far from the station",()=>{
  const s=at(filled(),{x:0,z:12});assert.equal(canSolve(s),false);assert.equal(solve(s,"closed-circuit"),s);
});
test("incorrect solution does not complete; correct answer awards XP once",()=>{
  const s=at(filled(),STATION);assert.equal(canSolve(s),true);assert.equal(solve(s,"open-circuit"),s);
  const next=solve(s,"closed-circuit");assert.equal(next.complete,true);assert.equal(points(next),200);assert.equal(solve(next,"closed-circuit"),next);
});
test("mobile and keyboard movement share normalized speed and world bounds",()=>{
  const s=createState();const cardinal=move(s,1,0,.05);const diagonal=move(s,1,1,.05);
  assert.ok(Math.abs(Math.hypot(cardinal.position.x-s.position.x,cardinal.position.z-s.position.z)-Math.hypot(diagonal.position.x-s.position.x,diagonal.position.z-s.position.z))<1e-9);
  assert.equal(move(at(s,{x:WORLD_LIMIT,z:0}),1,0,.05).position.x,WORLD_LIMIT);
  assert.equal(move(s,NaN,0,.05),s);assert.equal(move(s,1,0,-.1),s);
  assert.ok(move(s,1,0,10).position.x<1);
});
test("valid completed progress round trips through JSON",()=>{
  const s=solve(at(filled(),STATION),"closed-circuit");assert.deepEqual(restore(JSON.stringify(s)),s);
});
test("corrupt or unsupported saves return to training start",()=>{
  for(const bad of [null,"bad",{}, {version:99}, {...createState(),position:{x:500,z:0}}, {...createState(),inventory:["made-up"]}])assert.deepEqual(restore(bad),createState());
});
test("duplicate inventory and invalid completion do not increase progress",()=>{
  const s=restore({...createState(),inventory:["pencil","pencil"],complete:true});assert.deepEqual(s.inventory,["pencil"]);assert.equal(s.complete,false);assert.equal(points(s),25);
});
