// server/utils/deck.js
const crypto = require("crypto");
const RANKS = "2 3 4 5 6 7 8 9 T J Q K A".split(" ");
const SUITS = ["s","h","d","c"];

function makeDeck() {
  const deck = [];
  for (const r of RANKS) for (const s of SUITS) deck.push(r + s);
  for (let i = deck.length - 1; i > 0; --i) {
    const j = crypto.randomInt(0, i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

module.exports = { makeDeck };
