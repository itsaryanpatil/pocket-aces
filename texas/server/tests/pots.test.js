// server/tests/pots.test.js
const { buildPots } = require("../utils/pots");
const c1 = [{id:'A',contributed:100}, {id:'B',contributed:200}, {id:'C',contributed:300}];
console.log("case1:", buildPots(c1));
const c2 = [{id:'A',contributed:500}, {id:'B',contributed:500}, {id:'C',contributed:200}];
console.log("case2:", buildPots(c2));
