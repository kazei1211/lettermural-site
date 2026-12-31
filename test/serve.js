// node test/serve.js [port]: serves the site as GitHub Pages does, with 404.html for unknown addresses.
const http = require('http'), fs = require('fs'), path = require('path')
const root = path.resolve(__dirname, '..')
const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', ico: 'image/x-icon', png: 'image/png' }
const server = http.createServer((req, res) => {
  let name = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (name.endsWith('/')) name += 'index.html'
  let file = path.join(root, name), code = 200
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) [file, code] = [path.join(root, '404.html'), 404]
  res.writeHead(code, { 'content-type': types[path.extname(file).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' })
  res.end(fs.readFileSync(file))
})
module.exports = server
if (require.main === module) server.listen(process.argv[2] || 4173, '127.0.0.1', () => console.log('http://localhost:' + (process.argv[2] || 4173)))
