import assert from 'node:assert/strict';
import {normalizePath} from '../tools/layout-probe/shape.ts';
const p={x:0,y:0};
assert.deepEqual(normalizePath(p,[{end:p,control:null}]),{end:p,control:null,valid:true});
assert.deepEqual(normalizePath(p,[{end:p,control:{x:0,y:20}}]),{end:p,control:{x:0,y:20},valid:true});
assert.deepEqual(normalizePath(p,[{end:{x:0,y:10},control:{x:0,y:10}},{end:p,control:{x:0,y:10}}]),{end:p,control:{x:0,y:20},valid:true});
assert.equal(normalizePath(p,[{end:{x:-3,y:0},control:null}]).valid,true);
console.log('contact geometry: zero line, closed quadratic, subdivided closed quadratic and past-source end pass');
