// Shows the Tree Generator page to this PC, and to phones on the same network if Windows Firewall allows port 5214. It
// needs a server because browsers won't load JavaScript modules from a double-clicked file. Visitors can only read this
// folder's pages and code. With --open it also opens the page on this PC, even if the server is already running.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { exec } = require('child_process');

const PAGE = 'http://localhost:5214';
const phonePages = () => Object.values(os.networkInterfaces()).flat()
  .filter(a => a.family === 'IPv4' && !a.internal).map(a => `http://${a.address}:5214`).join(' or ');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.gd': 'text/plain; charset=utf-8', '.cs': 'text/plain; charset=utf-8' };
const open = () => { if (process.argv.includes('--open')) exec(`start "" "${PAGE}"`); };

// Windows Firewall may let Node accept connections from anywhere, so only answer this PC and home-network addresses.
const HOME = /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./;

http.createServer((req, res) => {
  if (!HOME.test(req.socket.remoteAddress)) return req.socket.destroy();
  const name = req.url.split('?')[0], file = path.join(__dirname, name === '/' ? 'index.html' : name);
  const type = TYPES[path.extname(file)];
  if (!type || !file.startsWith(__dirname + path.sep)) return res.writeHead(404).end(); // only this folder's pages and code
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(data);
  });
}).on('error', err => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.log(`Already running at ${PAGE}`);
  open();
}).listen(5214, '0.0.0.0', () => { // IPv4 only, to match HOME
  console.log(`Tree Generator is running.\nOn this PC: ${PAGE}\nOn a phone on the same network: ${phonePages()}\nClose this window to stop it.`);
  open();
});
