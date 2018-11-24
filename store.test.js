'use strict';
var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var http = require('http');
var FileRecordStore = require('./store').FileRecordStore;
var createSyncServer = require('./server').createSyncServer;

function request(port, method, route, key, body) {
  return new Promise(function (resolve, reject) {
    var req = http.request({ hostname: '127.0.0.1', port: port, method: method, path: route,
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' } }, function (res) {
      var chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () { resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString()) }); });
    });
    req.on('error', reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

(async function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'field-sync-'));
  var file = path.join(dir, 'records.json');
  var store = await new FileRecordStore(file).load();
  var server = createSyncServer(store, 'secret');
  try {
    await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
    var port = server.address().port;
    assert.strictEqual((await request(port, 'GET', '/changes', 'wrong')).status, 401);
    var change = { id: 'a', version: 1, updatedAt: 1, data: { status: 'open' } };
    assert.strictEqual((await request(port, 'POST', '/changes', 'secret', { changes: [change] })).status, 200);
    assert.strictEqual((await request(port, 'GET', '/changes', 'secret')).body.changes[0].id, 'a');
    assert.strictEqual((await new FileRecordStore(file).load()).list({})[0].data.status, 'open');
    assert.deepStrictEqual((await store.apply([change])).map(function (item) { return item.applied; }), [false]);
    console.log('Store and API checks passed');
  } finally {
    server.close();
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(dir);
  }
})().catch(function (error) { console.error(error); process.exitCode = 1; });
