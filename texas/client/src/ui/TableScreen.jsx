// client/src/ui/TableScreen.jsx
import React, { useEffect, useState } from "react";
import "./table.css";

function Seat({ seat, isYou, name, chips, status, hole, smallBlind, bigBlind, dealer }) {
  return (
    <div className={`seat ${isYou ? "you" : ""} ${status === "folded" ? "folded" : ""}`}>
      <div className="seat-top">
        <div className="avatar">{name?.[0] || "?"}</div>
        <div className="name">{name}</div>
      </div>
      <div className="chips">{chips}</div>
      <div className="seat-badges">
        {dealer && <span className="badge dealer">D</span>}
        {smallBlind && <span className="badge sb">SB</span>}
        {bigBlind && <span className="badge bb">BB</span>}
      </div>
      <div className="hole">
        {hole ? (
          hole.map((c, i) => (
            <div key={i} className={`card small ${status==="folded" ? "faded" : ""}`}>{c}</div>
          ))
        ) : (
          <div className="card back small">🂠</div>
        )}
      </div>
    </div>
  );
}

function Community({ cards }) {
  const slots = new Array(5).fill(null);
  return (
    <div className="community">
      {slots.map((_, i) => (
        <div key={i} className={`card big ${cards && cards[i] ? "" : "empty"}`}>
          {cards && cards[i] ? cards[i] : ""}
        </div>
      ))}
    </div>
  );
}

function ActionBar({ allowed, onAction, chips, minRaise, timer }) {
  const [raiseAmt, setRaiseAmt] = useState(minRaise || 100);
  useEffect(()=> setRaiseAmt(minRaise || 100), [minRaise]);
  return (
    <div className="actionbar">
      <div className="actions-left">
        <div className="chips-info">Your chips: <strong>{chips}</strong></div>
        <div className="timer">Time: <strong>{timer}s</strong></div>
      </div>
      <div className="actions-right">
        <button disabled={!allowed.includes("fold")} onClick={()=> onAction("fold")} className="btn">Fold</button>
        <button disabled={!allowed.includes("check")} onClick={()=> onAction("check")} className="btn">Check</button>
        <button disabled={!allowed.includes("call")} onClick={()=> onAction("call")} className="btn">Call</button>
        <div className="raise">
          <input type="number" min={minRaise} value={raiseAmt} onChange={e=> setRaiseAmt(Number(e.target.value))} />
          <button disabled={!allowed.includes("raise")} onClick={()=> onAction("raise", raiseAmt)} className="btn primary">Raise</button>
        </div>
      </div>
    </div>
  );
}

export default function TableScreen(props) {
  const [timer, setTimer] = useState(20);
  const [showdownOpen, setShowdownOpen] = useState(false);

  const room = props.room || {
    id: "table-1",
    round: "preflop",
    pot: 150,
    community: [],
    players: [
      { seat: 1, name: "You", chips: 1800, status: "active", hole: ["As","Kh"], dealer:false },
      { seat: 2, name: "Bob", chips: 3000, status: "active", hole: null, dealer:false },
      { seat: 3, name: "Cleo", chips: 2500, status: "active", hole: null, dealer:true },
      { seat: 4, name: "Dan", chips: 1500, status: "folded", hole: null, dealer:false },
      { seat: 5, name: "Eve", chips: 900, status: "active", hole: null, dealer:false }
    ],
    smallBlindSeat: 2,
    bigBlindSeat: 3,
  };

  useEffect(()=>{
    const t = setInterval(()=> setTimer(t => Math.max(0, t-1)), 1000);
    return ()=> clearInterval(t);
  },[]);

  function handleAction(act, amt) {
    console.log("action", act, amt);
    if (props.onAction) props.onAction(act, amt);
    if (act === "call") setShowdownOpen(true); // demo trigger
  }

  const players = room.players;
  const you = players.find(p => p.id && p.id === (props.meId || (players[0] && players[0].id))) || players[0];
  const others = players.filter(p => p !== you);

  return (
    <div className="table-screen">
      <div className="table-header">
        <div className="title">Table: {room.id}</div>
        <div className="meta">Round: {room.round} &nbsp;•&nbsp; Pot: <strong>{room.pot}</strong></div>
      </div>

      <div className="table-area">
        <div className="table-surface">
          <div className="top-row">
            {others.slice(0,2).map(p => (
              <Seat key={p.seat} seat={p.seat} name={p.name} chips={p.chips} status={p.status}
                hole={p.hole} smallBlind={room.smallBlindSeat===p.seat} bigBlind={room.bigBlindSeat===p.seat} dealer={p.dealer}/>
            ))}
          </div>

          <div className="middle-row">
            <div className="left-seat">{others[2] && <Seat {...others[2]} />}</div>
            <div className="center">
              <Community cards={room.community} />
              <div className="pot-chip">POT <div className="pot-amt">{room.pot}</div></div>
            </div>
            <div className="right-seat">{others[3] && <Seat {...others[3]} />}</div>
          </div>

          <div className="bottom-row">
            <div className="bottom-left">{others[4] && <Seat {...others[4]} />}</div>
            <div className="you-area">
              <Seat isYou={true} seat={you.seat} name={you.name} chips={you.chips} status={you.status} hole={you.hole} dealer={you.dealer}/>
            </div>
            <div className="bottom-right"></div>
          </div>

        </div>
      </div>

      <ActionBar allowed={["fold","call","raise","check"]} onAction={handleAction} chips={you ? you.chips : 0} minRaise={100} timer={timer} />

      {showdownOpen && (
        <div className="modal-overlay" onClick={()=> setShowdownOpen(false)}>
          <div className="modal" onClick={(e)=> e.stopPropagation()}>
            <h3>Showdown</h3>
            <div className="showdown-grid">
              {players.map(p => (
                <div className="show-player" key={p.seat}>
                  <div className="s-name">{p.name} {p.status==="folded" ? "(folded)" : ""}</div>
                  <div className="s-cards">
                    {(p.hole || ["??","??"]).map((c,i)=> <div className="card small" key={i}>{c}</div>)}
                  </div>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={()=> setShowdownOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
