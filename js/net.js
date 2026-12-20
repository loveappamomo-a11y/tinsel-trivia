/* Tinsel Trivia — peer-to-peer multiplayer over WebRTC (PeerJS).
   The host's browser is the game server: phones connect straight to it using the game PIN.
   No backend to run, so the whole game can be hosted as static files (e.g. GitHub Pages). */
const PREFIX = 'tinsel-trivia-xmas-v1-';

const Net = {
  available() { return typeof Peer !== 'undefined'; },

  /* ---------------- host ---------------- */
  host({ onReady, onJoin, onMessage, onLeave, onError }) {
    const conns = new Map(); // conn.peer -> { conn, key }
    let peer, pin, tries = 0, destroyed = false;
    function open() {
      pin = String(Math.floor(100000 + Math.random() * 900000));
      peer = new Peer(PREFIX + pin, { debug: 0 });
      peer.on('open', () => { tries = 0; onReady(pin); });
      peer.on('error', err => {
        if (err.type === 'unavailable-id' && tries++ < 5) { peer.destroy(); open(); return; }
        if (err.type === 'peer-unavailable') return;
        onError && onError(err);
      });
      peer.on('disconnected', () => { if (!destroyed) setTimeout(() => !destroyed && peer.reconnect(), 1000); });
      peer.on('connection', conn => {
        conn.on('data', raw => {
          let msg; try { msg = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return; }
          if (msg.t === 'join') {
            const rec = { conn, key: msg.key };
            conns.set(conn.peer, rec);
            onJoin(msg, reply => send(conn, reply), () => { conns.delete(conn.peer); setTimeout(() => conn.close(), 300); });
          } else {
            const rec = conns.get(conn.peer);
            if (rec) onMessage(rec.key, msg);
          }
        });
        const gone = () => { const rec = conns.get(conn.peer); if (rec) { conns.delete(conn.peer); onLeave(rec.key); } };
        conn.on('close', gone);
        conn.on('error', gone);
      });
    }
    function send(conn, msg) { try { if (conn.open) conn.send(JSON.stringify(msg)); } catch { } }
    open();
    return {
      get pin() { return pin; },
      sendTo(key, msg) { for (const r of conns.values()) if (r.key === key) send(r.conn, msg); },
      broadcast(msg) { const s = JSON.stringify(msg); for (const r of conns.values()) { try { if (r.conn.open) r.conn.send(s); } catch { } } },
      drop(key) { for (const [id, r] of conns) if (r.key === key) { send(r.conn, { t: 'kicked' }); conns.delete(id); setTimeout(() => r.conn.close(), 300); } },
      destroy() { destroyed = true; this.broadcast({ t: 'closed' }); setTimeout(() => peer && peer.destroy(), 300); },
    };
  },

  /* ---------------- player ---------------- */
  join(pin, hello, { onMessage, onClose, onError }) {
    let peer = new Peer({ debug: 0 }), conn = null, opened = false, closedByUs = false;
    const timer = setTimeout(() => { if (!opened) { onError(new Error('Could not find a game with that PIN. Check the PIN and that the host screen is still open.')); cleanup(); } }, 12000);
    function cleanup() { closedByUs = true; clearTimeout(timer); try { peer.destroy(); } catch { } }
    peer.on('open', () => {
      conn = peer.connect(PREFIX + pin, { reliable: true, serialization: 'raw' });
      conn.on('open', () => { opened = true; clearTimeout(timer); conn.send(JSON.stringify(hello)); });
      conn.on('data', raw => { let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return; } onMessage(m); });
      conn.on('close', () => { if (!closedByUs) onClose(); });
      conn.on('error', () => { if (!closedByUs && opened) onClose(); });
    });
    peer.on('error', err => {
      if (opened) return;
      clearTimeout(timer);
      const msg = err.type === 'peer-unavailable' ? 'No game found with that PIN. Check the number on the TV.'
        : err.type === 'network' || err.type === 'server-error' ? 'Could not reach the game network. Check your internet connection.'
        : 'Connection problem: ' + (err.message || err.type);
      onError(new Error(msg));
      cleanup();
    });
    return {
      send(msg) { try { conn && conn.open && conn.send(JSON.stringify(msg)); } catch { } },
      close: cleanup,
    };
  },
};
