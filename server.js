const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

// Minimal RFC 6455 WebSocket helpers (zero external dependencies)
function sendWsFrame(socket, dataObj) {
  if (!socket || socket.destroyed) return;
  const payload = Buffer.from(JSON.stringify(dataObj), 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeUInt32BE(0, 2);
    header.writeUInt32BE(len, 6);
  }
  try {
    socket.write(Buffer.concat([header, payload]));
  } catch (e) {}
}

function attachWsClient(socket, onMessage, onClose) {
  let buffer = Buffer.alloc(0);

  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const byte1 = buffer[0];
      const byte2 = buffer[1];
      const opcode = byte1 & 0x0f;
      const masked = (byte2 & 0x80) !== 0;
      let payloadLen = byte2 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        payloadLen = buffer.readUInt32BE(6);
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + payloadLen) return;

      const mask = masked ? buffer.slice(offset, offset + 4) : null;
      const payload = buffer.slice(offset + maskLen, offset + maskLen + payloadLen);
      buffer = buffer.slice(offset + maskLen + payloadLen);

      if (opcode === 0x8) {
        socket.end();
        return;
      }
      if (opcode === 0x9) {
        // Pong
        try { socket.write(Buffer.from([0x8a, 0x00])); } catch (e) {}
        continue;
      }
      if (opcode === 0x1) {
        if (masked && mask) {
          for (let i = 0; i < payload.length; i++) {
            payload[i] ^= mask[i % 4];
          }
        }
        try {
          const msg = JSON.parse(payload.toString('utf8'));
          onMessage(msg);
        } catch (e) {}
      }
    }
  });

  socket.on('close', onClose);
  socket.on('error', () => {
    try { socket.destroy(); } catch (e) {}
    onClose();
  });
}

// LAN Room Manager
const rooms = new Map();

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? generateCode() : code;
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  if (cleanUrl === '/api/lan-info') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ips: getLanIps(), port: PORT }));
    return;
  }

  let filePath = path.join(ROOT, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  let joinedRoom = null;
  let role = null;

  const cleanup = () => {
    if (!joinedRoom) return;
    const room = rooms.get(joinedRoom);
    if (!room) return;
    if (role === 'host') {
      if (room.guest) sendWsFrame(room.guest, { type: 'opponent_left' });
      rooms.delete(joinedRoom);
    } else if (role === 'guest') {
      room.guest = null;
      if (room.host) sendWsFrame(room.host, { type: 'opponent_left' });
    }
    joinedRoom = null;
    role = null;
  };

  attachWsClient(socket, (msg) => {
    if (msg.type === 'create_room') {
      cleanup();
      const code = generateCode();
      rooms.set(code, { host: socket, guest: null });
      joinedRoom = code;
      role = 'host';
      sendWsFrame(socket, { type: 'room_created', code, ips: getLanIps(), port: PORT });
    } else if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendWsFrame(socket, { type: 'error', message: `Room ${code} tidak ditemukan.` });
        return;
      }
      if (room.guest) {
        sendWsFrame(socket, { type: 'error', message: `Room ${code} sudah penuh.` });
        return;
      }
      cleanup();
      room.guest = socket;
      joinedRoom = code;
      role = 'guest';
      sendWsFrame(socket, { type: 'room_joined', code, role: 'guest' });
      sendWsFrame(room.host, { type: 'guest_joined', code });
    } else if (msg.type === 'start_match' && joinedRoom && role === 'host') {
      const room = rooms.get(joinedRoom);
      if (room && room.guest) {
        sendWsFrame(room.guest, { type: 'match_started' });
      }
    } else if (msg.type === 'state_sync' && joinedRoom && role === 'host') {
      const room = rooms.get(joinedRoom);
      if (room && room.guest) sendWsFrame(room.guest, msg);
    } else if (msg.type === 'guest_cmd' && joinedRoom && role === 'guest') {
      const room = rooms.get(joinedRoom);
      if (room && room.host) sendWsFrame(room.host, msg);
    } else if (msg.type === 'match_end' && joinedRoom && role === 'host') {
      const room = rooms.get(joinedRoom);
      if (room && room.guest) sendWsFrame(room.guest, msg);
    } else if (msg.type === 'leave_room') {
      cleanup();
    }
  }, cleanup);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n================================================');
  console.log('  PERANG STICKMAN — Local LAN Server Aktif!');
  console.log(`  Lokal : http://localhost:${PORT}`);
  const ips = getLanIps();
  ips.forEach(ip => console.log(`  LAN   : http://${ip}:${PORT}`));
  console.log('================================================\n');
});
