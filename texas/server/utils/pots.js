// server/utils/pots.js
// playersContrib: [{ id, contributed }]
function buildPots(playersContrib) {
  const arr = playersContrib.map(p => ({ id: p.id, contributed: p.contributed }));
  const pots = [];
  while (arr.some(a => a.contributed > 0)) {
    const positive = arr.filter(a => a.contributed > 0);
    const min = Math.min(...positive.map(a => a.contributed));
    const eligible = positive.map(a => a.id);
    const potAmt = min * eligible.length;
    pots.push({ amount: potAmt, eligible: eligible.slice() });
    for (const a of arr) if (a.contributed > 0) a.contributed -= min;
  }
  return pots;
}

module.exports = { buildPots };
