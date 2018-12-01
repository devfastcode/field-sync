# Field Sync

A small offline-first synchronization core for field-service records. It handles incoming changes by version, keeps deletion tombstones, and compacts local changes before upload. The module has no runtime dependencies.

```js
const { applyChange, pendingSince } = require('./index');
const records = new Map();
applyChange(records, { id: 'job-42', version: 1, updatedAt: Date.now(), data: { status: 'open' } });
console.log(pendingSince(records, {}));
```

Run `npm test` with Node.js 10 or newer. The core module works in memory, while the service below adds file persistence and API-key authentication.

## Sync service

`FileRecordStore` persists records with atomic file replacement and serializes concurrent writes. The HTTP service provides `GET /changes?versions={...}` and `POST /changes`. Set `API_KEY` before starting it.

```sh
API_KEY=change-this-key DATA_FILE=./data/records.json npm start
```

Send `Authorization: Bearer <key>` to the changes endpoint. A POST body looks like `{"changes":[{"id":"job-42","version":2,"updatedAt":1730000000,"data":{"status":"done"}}]}`. The server returns which changes were applied. Use server-assigned monotonically increasing versions in a multi-client deployment, and restrict access with TLS at the edge.

Historical commit dates in this repository were reconstructed in 2026 for a portfolio timeline. The repository and implementation were created in 2026.
