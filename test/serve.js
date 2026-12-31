// node test/serve.js [port]: serves the site as GitHub Pages does, with 404.html for unknown addresses.
const http = require('http'), fs = require('fs'), path = require('path')
const root = path.resolve(__dirname, '..')
const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', ico: 'image/x-icon', png: 'image/png', mp4: 'video/mp4' }
const server = http.createServer((req, res) => {
  let name = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (name.endsWith('/')) name += 'index.html'
  let file = path.join(root, name), code = 200
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) [file, code] = [path.join(root, '404.html'), 404]
  const all = fs.readFileSync(file), part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
  if (part && +part[1] < all.length) {
    const from = +part[1], to = Math.min(part[2] ? +part[2] : Infinity, all.length - 1)
    res.writeHead(206, { 'content-type': types[path.extname(file).slice(1)] || 'application/octet-stream', 'content-range': `bytes ${from}-${to}/${all.length}`, 'accept-ranges': 'bytes', 'cache-control': 'no-store' })
    return res.end(all.subarray(from, to + 1))
  }
  res.writeHead(code, { 'content-type': types[path.extname(file).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' })
  res.end(all)
})
module.exports = server
if (require.main === module) server.listen(process.argv[2] || 4173, '127.0.0.1', () => console.log('http://localhost:' + (process.argv[2] || 4173)))
