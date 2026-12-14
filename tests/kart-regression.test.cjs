const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(process.env.KART_SOURCE || 'index.html','utf8');
const extract=(name,next)=>html.slice(html.indexOf(`function ${name}(`),html.indexOf(`function ${next}(`));
function speedAfter(fps) {
 const context={inputs:{},PHYSICS:{accel:25,drag:.98,maxSpeed:40},player:{speed:20,heading:0,driftAngle:0,velocity:{clone(){return {multiplyScalar(){return {}}}}},mesh:{position:{add(){}},rotation:{}}},animateWheels(){},spawnDriftParticles(){},session:{},THREE:{MathUtils:{lerp:(a,b,t)=>a+(b-a)*t}},Math};
 vm.createContext(context);
 vm.runInContext(extract('updatePlayerCar','updateAICar'),context);
 for(let i=0;i<fps;i++)context.updatePlayerCar(1/fps);
 return context.player.speed;
}
test('coasting loses the same speed at 30, 60 and 120 FPS',()=>{
 const speeds=[30,60,120].map(speedAfter);
 assert.ok(Math.max(...speeds)-Math.min(...speeds)<.00001,JSON.stringify(speeds));
});
function inputFixture(){
 const make=()=>({style:{},events:{},addEventListener(n,f){const previous=this.events[n]; this.events[n]=previous ? (...args)=>{previous(...args);f(...args);} : f;},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}});
 const nodes=Object.fromEntries(['pedal-gas','pedal-brake','btn-drift','btn-item','steering-wheel'].map(x=>[x,make()]));
 const doc=make(),win=make();doc.getElementById=id=>nodes[id];
 const context={inputs:{up:false,down:false,left:false,right:false,drift:false,item:false,steerValue:0},document:doc,window:win,console,Math};
 vm.createContext(context);vm.runInContext(extract('setupInputs','animate'),context);context.setupInputs();
 return {context,nodes,win};
}
test('losing focus releases held throttle, drift and steering',()=>{
 const {context,nodes,win}=inputFixture();
 Object.assign(context.inputs,{up:true,drift:true,steerValue:1,item:true});
 assert.equal(typeof win.events.blur,'function');win.events.blur();
 assert.equal(context.inputs.up,false);assert.equal(context.inputs.drift,false);assert.equal(context.inputs.steerValue,0);assert.equal(context.inputs.item,false);
});
test('cancelled pointer releases throttle and ignores unrelated pointer releases',()=>{
 const {context,nodes}=inputFixture();const gas=nodes['pedal-gas'];
 assert.equal(typeof gas.events.pointerdown,'function');
 const e=id=>({pointerId:id,preventDefault(){}});
 gas.events.pointerdown(e(1));assert.equal(context.inputs.up,true);
 gas.events.pointerup(e(2));assert.equal(context.inputs.up,true);
 gas.events.pointercancel(e(1));assert.equal(context.inputs.up,false);
});

test('race position tracks forward laps across the start line and reverse travel',()=>{
 const context={Math};vm.createContext(context);vm.runInContext(extract('raceProgress','updateHUD'),context);
 const car={mesh:{position:{x:40,z:0}}};
 assert.equal(context.raceProgress(car),0);
 for(const angle of [Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*2,Math.PI*2.5]) {
   car.mesh.position={x:40*Math.cos(angle),z:-40*Math.sin(angle)};
   assert.ok(Math.abs(context.raceProgress(car)-angle)<1e-9);
 }
 car.mesh.position={x:40,z:0};assert.ok(Math.abs(context.raceProgress(car)-Math.PI*2)<1e-9);
});
