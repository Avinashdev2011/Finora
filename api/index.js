const { server } = require('../backend/server.js');

module.exports = (req, res) => {
  return new Promise((resolve) => {
    res.on('finish', resolve);
    res.on('close', resolve);
    server.emit('request', req, res);
  });
};
