'use strict';
var assert = require('assert');
var sync = require('./index');

var state = new Map();
sync.mergeChanges(state, [
  { id: 'ticket-1', version: 2, updatedAt: 20, data: { status: 'done' } },
  { id: 'ticket-1', version: 1, updatedAt: 10, data: { status: 'open' } }
]);
assert.strictEqual(state.get('ticket-1').data.status, 'done');
assert.strictEqual(sync.applyChange(state, { id: 'ticket-1', version: 2, updatedAt: 21 }).applied, false);
sync.applyChange(state, { id: 'ticket-1', version: 3, updatedAt: 30, deleted: true });
assert.strictEqual(state.get('ticket-1').data, null);
assert.strictEqual(sync.pendingSince(state, { 'ticket-1': 2 })[0].deleted, true);
assert.deepStrictEqual(sync.compactOutbox([
  { id: 'a', version: 1, updatedAt: 1 }, { id: 'b', version: 1, updatedAt: 2 }, { id: 'a', version: 2, updatedAt: 3 }
]).map(function (item) { return item.id; }), ['b', 'a']);
console.log('Core sync checks passed');
