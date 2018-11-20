'use strict';
var http = require('http');
var crypto = require('crypto');
var FileRecordStore = require('./store').FileRecordStore;

function send(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

function createSyncServer(store, apiKey) {
  if (!apiKey) throw new Error('apiKey is required');
  return http.createServer(function (req, res) {
    if (req.url === '/health' && req.method === 'GET') return send(res, 200, { status: 'ok' });
    var token = (req.headers.authorization || '').replace(/^Bearer /, '');
    var valid = token.length === apiKey.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(apiKey));
    if (!valid) return send(res, 401, { error: 'unauthorized' });
    var url;
    try { url = new URL(req.url, 'http://localhost'); }
    catch (error) { return send(res, 400, { error: 'invalid URL' }); }
    if (url.pathname !== '/changes') return send(res, 404, { error: 'not found' });
    if (req.method === 'GET') {
      try { return send(res, 200, { changes: store.list(JSON.parse(url.searchParams.get('versions') || '{}')) }); }
      catch (error) { return send(res, 400, { error: error.message }); }
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
    var chunks = [];
    var size = 0;
    var tooLarge = false;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > 1000000) { tooLarge = true; chunks = []; return; }
      if (tooLarge) return;
      chunks.push(chunk);
    });
    req.on('end', function () {
      if (tooLarge) return send(res, 413, { error: 'body too large' });
      var changes;
      try { changes = JSON.parse(Buffer.concat(chunks).toString('utf8')).changes; }
      catch (error) { return send(res, 400, { error: 'invalid JSON' }); }
      store.apply(changes).then(function (results) {
        send(res, 200, { applied: results.map(function (item) { return item.applied; }) });
      }).catch(function (error) { send(res, error instanceof TypeError ? 400 : 500, { error: error.message }); });
    });
  });
}

if (require.main === module) {
  new FileRecordStore(process.env.DATA_FILE || './data/records.json').load().then(function (store) {
    createSyncServer(store, process.env.API_KEY).listen(Number(process.env.PORT || 3000), '127.0.0.1');
  }).catch(function (error) { console.error(error); process.exitCode = 1; });
}

module.exports = { createSyncServer: createSyncServer };
