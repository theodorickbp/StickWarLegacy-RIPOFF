class LanMultiplayer {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.role = null; // 'host' (Player 1 - Order) | 'guest' (Player 2 - Chaos)
    this.roomCode = null;
    this.handlers = {};
  }

  on(type, fn) {
    this.handlers[type] = fn;
  }

  emitLocal(type, data) {
    if (this.handlers[type]) this.handlers[type](data);
  }

  connect() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.connected) {
        resolve();
        return;
      }
      if (window.location.protocol === 'file:') {
        reject(new Error('Jalankan server LAN dulu dengan perintah: node server.js lalu buka http://localhost:3000'));
        return;
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}`;
      try {
        this.ws = new WebSocket(url);
      } catch (e) {
        reject(e);
        return;
      }

      const timeout = setTimeout(() => {
        if (!this.connected) reject(new Error('Gagal terhubung ke Server LAN. Pastikan "node server.js" sedang berjalan.'));
      }, 3500);

      this.ws.onopen = () => {
        clearTimeout(timeout);
        this.connected = true;
        resolve();
      };

      this.ws.onerror = () => {
        clearTimeout(timeout);
        this.connected = false;
        reject(new Error('Koneksi WebSocket gagal. Pastikan membuka game lewat http://<IP-LAN>:3000'));
      };

      this.ws.onclose = () => {
        this.connected = false;
        this.emitLocal('disconnected', {});
      };

      this.ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          this.emitLocal(msg.type, msg);
        } catch (e) {}
      };
    });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  createRoom() {
    this.role = 'host';
    this.send({ type: 'create_room' });
  }

  joinRoom(code) {
    this.role = 'guest';
    this.send({ type: 'join_room', code: code.trim().toUpperCase() });
  }

  leaveRoom() {
    this.send({ type: 'leave_room' });
    this.role = null;
    this.roomCode = null;
  }
}

const LAN = new LanMultiplayer();
