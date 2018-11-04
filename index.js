'use strict';

function validate(change) {
  if (!change || typeof change.id !== 'string' || !change.id.trim()) throw new TypeError('id is required');
  if (!Number.isInteger(change.version) || change.version < 1) throw new TypeError('version must be positive');
  if (!Number.isFinite(change.updatedAt)) throw new TypeError('updatedAt must be numeric');
}

function applyChange(state, change) {
  validate(change);
  var current = state.get(change.id);
  if (current && change.version <= current.version) return { applied: false, record: current };
  var record = { id: change.id, version: change.version, updatedAt: change.updatedAt,
    deleted: Boolean(change.deleted), data: change.deleted ? null : JSON.parse(JSON.stringify(change.data || {})) };
  state.set(change.id, record);
  return { applied: true, record: record };
}

function mergeChanges(state, changes) {
  return changes.map(function (change) { return applyChange(state, change); });
}

function pendingSince(state, versions) {
  versions = versions || {};
  return Array.from(state.values())
    .filter(function (record) { return record.version > (versions[record.id] || 0); })
    .sort(function (a, b) { return a.updatedAt - b.updatedAt || a.id.localeCompare(b.id); });
}

function compactOutbox(changes) {
  var latest = new Map();
  changes.forEach(function (change) {
    validate(change);
    var previous = latest.get(change.id);
    if (!previous || change.version > previous.version) latest.set(change.id, change);
  });
  return Array.from(latest.values()).sort(function (a, b) { return a.updatedAt - b.updatedAt || a.id.localeCompare(b.id); });
}

module.exports = { applyChange: applyChange, mergeChanges: mergeChanges, pendingSince: pendingSince, compactOutbox: compactOutbox };
