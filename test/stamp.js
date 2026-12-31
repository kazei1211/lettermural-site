// Puts a mark made from the content behind the style and script addresses, so a browser never mixes a new page with old
// files it has kept. test/check.js does this at each start; alone: node test/stamp.js
const fs = require('fs'), path = require('path'), { createHash } = require('crypto')
const file = name => path.join(__dirname, '..', name)
for (const page of ['index.html', '404.html']) {
  const old = fs.readFileSync(file(page), 'utf8')
  const next = old.replace(/"\/([a-z]+\.(?:css|js))(?:\?v=\w+)?"/g, (_, name) => `"/${name}?v=${createHash('sha1').update(fs.readFileSync(file(name), 'utf8').replaceAll('\r', '')).digest('hex').slice(0, 8)}"`)
  if (next !== old) fs.writeFileSync(file(page), next)
}
