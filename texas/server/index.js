// server/index.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { makeDeck } = require("./utils/deck");
const { buildPots } = require("./utils/pots");
const { Hand } = require("pokersolver");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const PORT = process.env.PORT || 4000;
const rooms = new Map();

app.get("/", (req, res) => res.send("Poker MVP server is up"));

function summarizeRoom(room) {
  return {
    id: room.id,
    players: room.players.map(p => ({ id: p.id, name: p.name, seat: p.seat, chips: p.chips, status: p.status, bet: p.bet })),
    round: room.round,
    community: room.community,
    pot: room.pot
  };
}

io.on("connection", socket => {
  console.log("client connected", socket.id);

  socket.on("create_room", ({ roomId, name }, cb) => {
    if (rooms.has(roomId)) return cb && cb({ ok:false, reason: "exists" });
    const room = {
      id: roomId,
      players: [],
      dealerIndex: 0,
      deck: [],
      community: [],
      pot: 0,
      round: "waiting",
      smallBlind: 50,
      bigBlind: 100
    };
    rooms.set(roomId, room);
    socket.join(roomId);
    const player = { socketId: socket.id, id: socket.id, name: name||"Anon", seat: 1, chips: 2000, bet: 0, status: "active" };
    room.players.push(player);
    io.to(roomId).emit("room_update", { room: summarizeRoom(room) });
    cb && cb({ ok:true });
  });

  socket.on("join_room", ({ roomId, name }, cb) => {
    const room = rooms.get(roomId);
    if (!room) return cb && cb({ ok:false, reason:"no_room" });
    if (room.players.length >= 9) return cb && cb({ ok:false, reason:"full" });
    socket.join(roomId);
    const seat = room.players.length + 1;
    const player = { socketId: socket.id, id: socket.id, name: name||"Anon", seat, chips: 2000, bet: 0, status: "active" };
    room.players.push(player);
    io.to(roomId).emit("room_update", { room: summarizeRoom(room) });
    cb && cb({ ok:true });
    if (room.players.length >= 2 && room.round === "waiting") startHand(roomId);
  });

  socket.on("action", ({ roomId, action, amount }, cb) => {
    const room = rooms.get(roomId);
    if (!room) return cb && cb({ ok:false, reason:"no_room" });
    const player = room.players.find(p => p.socketId === socket.id);
    if (!player) return cb && cb({ ok:false, reason:"not_in_room" });

    if (action === "fold") {
      player.status = "folded";
      io.to(roomId).emit("player_action", { by: player.id, action: "fold" });
    } else if (action === "call") {
      const currentMax = Math.max(...room.players.map(p=>p.bet));
      const toCall = currentMax - player.bet;
      const amt = Math.min(player.chips, toCall);
      player.chips -= amt;
      player.bet += amt;
      room.pot += amt;
      io.to(roomId).emit("player_action", { by: player.id, action: "call", amount: amt });
    } else if (action === "raise") {
      const raiseAmt = amount || 0;
      if (raiseAmt <= 0 || raiseAmt > player.chips) return cb && cb({ ok:false, reason:"invalid_amount" });
      player.chips -= raiseAmt;
      player.bet += raiseAmt;
      room.pot += raiseAmt;
      io.to(roomId).emit("player_action", { by: player.id, action: "raise", amount: raiseAmt });
    }
    cb && cb({ ok:true });
  });

  socket.on("disconnect", () => {
    console.log("disconnect", socket.id);
    for (const [id, room] of rooms) {
      const idx = room.players.findIndex(p => p.socketId === socket.id);
      if (idx !== -1) {
        room.players.splice(idx, 1);
        io.to(room.id).emit("room_update", { room: summarizeRoom(room) });
        if (room.players.length === 0) rooms.delete(room.id);
      }
    }
  });
});

function startHand(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  room.deck = makeDeck();
  room.community = [];
  room.players.forEach(p => { p.bet = 0; p.status = "active"; p.hole = []; });
  for (const p of room.players) {
    p.hole = [ room.deck.pop(), room.deck.pop() ];
    io.to(p.socketId).emit("private_cards", { cards: p.hole });
  }
  const sbIndex = (room.dealerIndex + 1) % room.players.length;
  const bbIndex = (room.dealerIndex + 2) % room.players.length;
  const sb = room.players[sbIndex];
  const bb = room.players[bbIndex];
  const sbAmt = Math.min(room.smallBlind, sb.chips);
  const bbAmt = Math.min(room.bigBlind, bb.chips);
  sb.chips -= sbAmt; sb.bet = sbAmt;
  bb.chips -= bbAmt; bb.bet = bbAmt;
  room.pot = sbAmt + bbAmt;
  room.round = "preflop";
  io.to(room.id).emit("hand_started", summarizeRoom(room));
  setTimeout(()=> dealFlop(roomId), 1500);
}

function dealFlop(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  room.deck.pop();
  const flop = [ room.deck.pop(), room.deck.pop(), room.deck.pop() ];
  room.community.push(...flop);
  room.round = "flop";
  io.to(roomId).emit("community", { cards: room.community });
  setTimeout(()=> dealTurn(roomId), 1200);
}

function dealTurn(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  room.deck.pop();
  room.community.push(room.deck.pop());
  room.round = "turn";
  io.to(roomId).emit("community", { cards: room.community });
  setTimeout(()=> dealRiver(roomId), 1200);
}

function dealRiver(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  room.deck.pop();
  room.community.push(room.deck.pop());
  room.round = "river";
  io.to(roomId).emit("community", { cards: room.community });
  setTimeout(()=> showdown(roomId), 1500);
}

function showdown(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  const contributions = room.players.map(p => ({ id: p.id, contributed: p.bet }));
  const pots = buildPots(contributions);
  const potWinners = pots.map(pot => {
    const eligiblePlayers = room.players.filter(pl => pot.eligible.includes(pl.id) && pl.status !== "folded");
    const hands = eligiblePlayers.map(ep => Hand.solve([...ep.hole, ...room.community]));
    let bestIndex = 0;
    for (let i = 1; i < hands.length; ++i) if (hands[i].rank > hands[bestIndex].rank) bestIndex = i;
    return { pot: pot.amount, winner: eligiblePlayers[bestIndex].id, hand: hands[bestIndex].name };
  });

  const reveal = room.players.map(p => ({ id: p.id, name: p.name, hole: p.hole }));
  room.round = "showdown";
  io.to(roomId).emit("showdown", { reveal, pots: potWinners });

  room.dealerIndex = (room.dealerIndex + 1) % room.players.length;
  room.players.forEach(p => { p.bet = 0; delete p.hole; });
  room.pot = 0;
  room.round = "waiting";
  io.to(roomId).emit("room_update", { room: summarizeRoom(room) });
}

server.listen(PORT, () => console.log("Server listening on", PORT));
