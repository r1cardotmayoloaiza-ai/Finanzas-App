import {test} from 'node:test';
import assert from 'node:assert/strict';
import {swipeDirection} from '../lib/carousel-swipe.mjs';
test('el deslizamiento horizontal navega sin confundir el desplazamiento vertical',()=>{
 const start={x:100,y:100};
 assert.equal(swipeDirection(start,{x:20,y:110}),1);
 assert.equal(swipeDirection(start,{x:180,y:110}),-1);
 assert.equal(swipeDirection(start,{x:70,y:100}),0);
 assert.equal(swipeDirection(start,{x:60,y:20}),0);
 assert.equal(swipeDirection(start,{x:40,y:30}),0);
 assert.equal(swipeDirection(null,{x:20,y:20}),0);
});
