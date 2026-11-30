import {test} from 'node:test';
import assert from 'node:assert/strict';
import {distanceMetres,validatePosition,validateZone} from './geo-tools.mjs';
const zone={latitude:11,longitude:77,radius_metres:100,enabled:true},now=Date.now(),position={latitude:11,longitude:77,accuracy_metres:5,captured_at:now,consent:true};
test('100m office boundary includes reported accuracy; outside, uncertain, stale and nonconsensual positions fail',()=>{
 assert.equal(validatePosition(position,now,zone).distance_metres,0);assert.ok(distanceMetres(zone,{latitude:11.001,longitude:77})>100);
 for(const changes of [{latitude:11.002},{latitude:11.0008,accuracy_metres:30},{accuracy_metres:101},{accuracy_metres:0},{latitude:91},{consent:false},{captured_at:now-120001},{captured_at:now+10001}])assert.throws(()=>validatePosition({...position,...changes},now,zone));
 assert.throws(()=>validatePosition(position,now,{...zone,enabled:false}));assert.throws(()=>validateZone({...zone,radius_metres:0}));assert.throws(()=>validateZone({...zone,latitude:'11'}));
});
test('OD capture is location evidence without office boundary restrictions',()=>{assert.equal(validatePosition({...position,latitude:12},now).latitude,12);});

test('Developer radius applies on server and validates numeric limits',()=>{for(const radius_metres of [10,100,500,1000])validateZone({...zone,radius_metres});for(const radius_metres of [9,1001,100.5,'100',NaN])assert.throws(()=>validateZone({...zone,radius_metres}));assert.ok(validatePosition({...position,latitude:11.002},now,{...zone,radius_metres:500}).distance_metres>100);});
