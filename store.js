'use strict';
var fs = require('fs');
var path = require('path');
var sync = require('./index');

function FileRecordStore(file) { this.file = file; this.records = new Map(); this.writeChain = Promise.resolve(); }

FileRecordStore.prototype.load = async function () {
  try {
    var data = JSON.parse(await fs.promises.readFile(this.file, 'utf8'));
    if (!Array.isArray(data)) throw new Error('record store must contain an array');
    this.records = new Map(data.map(function (record) { return [record.id, record]; }));
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  return this;
};

FileRecordStore.prototype.list = function (versions) { return sync.pendingSince(this.records, versions); };

FileRecordStore.prototype.apply = function (changes) {
  if (!Array.isArray(changes)) return Promise.reject(new TypeError('changes must be an array'));
  var self = this;
  var operation = this.writeChain.then(async function () {
    var next = new Map(self.records);
    var results = changes.map(function (change) { return sync.applyChange(next, change); });
    await fs.promises.mkdir(path.dirname(self.file), { recursive: true });
    var temporary = self.file + '.' + process.pid + '.' + Date.now() + '.tmp';
    await fs.promises.writeFile(temporary, JSON.stringify(Array.from(next.values()), null, 2));
    await fs.promises.rename(temporary, self.file);
    self.records = next;
    return results;
  });
  this.writeChain = operation.catch(function () {});
  return operation;
};

module.exports = { FileRecordStore: FileRecordStore };
