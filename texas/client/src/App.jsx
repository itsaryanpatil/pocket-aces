import React, { useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";
import TableScreen from "./ui/TableScreen";

const SERVER = import.meta.env.VITE_SERVER || "http://localhost:4000";

export default function App() {
  const [socket, setSocket] = useState(null);
  const [room, setRoom] = useState(null);
  const [myCards, setMyCards] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    const s = io(SERVER);
    socketRef.current = s;
    setSocket(s);

    s.on("connect", () => console.log("connected", s.id));
    s.on("room_update", ({ room }) => setRoom(room));
    s.on("private_cards", ({ cards }) => setMyCards(cards));
    s.on("hand_started", (payload) => setRoom(payload.room || payload));
    s.on("community", ({ cards }) => setRoom(prev => ({ ...prev, community: cards })));
    s.on("player_action", (a) => {
      console.log("player_action", a);
      // update minimal: re-request or rely on room_update from server for authoritative state
    });
    s.on("showdown", (data) => {
      console.log("showdown", data);
      // reveal modal via TableScreen if you want; TableScreen also supports local showdown demo
      alert("Showdown! Check console for details.");
    });

    return () => s.disconnect();
  }, []);

  function createRoom() {
    const roomId = prompt("room id") || ("r" + Math.random().toString(36).slice(2,8));
    const name = prompt("your name") || "you";
    socketRef.current.emit("create_room", { roomId, name }, (res) => {
      if (!res.ok) alert("create error: " + res.reason);
      else { setRoom({ id: roomId, players: [] }); setMyCards(null); }
    });
  }

  function joinRoom() {
    const roomId = prompt("room id");
    if (!roomId) return;
    const name = prompt("your name") || "you";
    socketRef.current.emit("join_room", { roomId, name }, (res) => {
      if (!res.ok) alert("join failed: " + res.reason);
      else { setMyCards(null); }
    });
  }

  function handleAction(act, amt) {
    if (!room) return alert("Join a room first");
    socketRef.current.emit("action", { roomId: room.id, action: act, amount: amt }, (res) => {
      if (!res || !res.ok) console.log("action result", res);
    });
  }

  // inject myCards into the room state for UI convenience: only show to self
  const roomForUI = room ? { ...room, players: room.players.map(p => ({ ...p, hole: (p.id === socketRef.current?.id ? myCards : null) })) } : null;

  return (
    <div>
      <div style={{ padding: 12 }}>
        <button onClick={createRoom}>Create Room</button>
        <button onClick={joinRoom} style={{ marginLeft: 8 }}>Join Room</button>
        <span style={{ marginLeft: 18 }}>Connected: {socket ? (socket.connected ? "yes" : "no") : "no"}</span>
      </div>

      <TableScreen room={roomForUI} onAction={handleAction} />
    </div>
  );
}
