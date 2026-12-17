// Trusted Cacique snapshot, already validated and sorted by dependency.
function publisher({ client }, binary, database) {
  const write = client(binary, database, 'writer');
  return {
    publish({version, nodes, ...unsupported}) {
      if (Object.keys(unsupported).length) {
        throw new Error('Unsupported policy fields');
      }
      return write([{op: 'publish', version, nodes}])[0];
    },
    replace({base, version, node, grants, bans, ...unsupported}) {
      if (Object.keys(unsupported).length) {
        throw new Error('Unsupported policy fields');
      }
      return write([{op:'replace', base, version, node, grants, bans}])[0];
    },
    reparent({base, version, node, parents, ...unsupported}) {
      if (Object.keys(unsupported).length) {
        throw new Error('Unsupported policy fields');
      }
      return write([{op:'reparent', base, version, node, parents}])[0];
    },
  };
}
module.exports = { publisher };
