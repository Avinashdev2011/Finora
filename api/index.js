let mod = null;
let loadErr = null;
try {
  mod = require('../backend/server.js');
} catch (e) {
  loadErr = e;
}

module.exports = (req, res) => {
  if (loadErr || !mod?.server) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Server load error: ' + (loadErr?.message || 'unknown') }));
    return;
  }
  return new Promise((resolve) => {
    res.on('finish', resolve);
    res.on('close', resolve);
    mod.server.emit('request', req, res);
  });
};
