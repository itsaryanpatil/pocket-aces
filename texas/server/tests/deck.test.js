// server/tests/deck.test.js
const { makeDeck } = require("../utils/deck");
const deck = makeDeck();
console.log("deck length:", deck.length);
console.log("unique:", new Set(deck).size === 52 ? "OK" : "FAIL");
console.log(deck.slice(0,10).join(", "));
