// The site as built, under its policy, and a page of plain canvases to set beside it: serve.mjs CERTIFICATE PORT
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:https'
import { extname, join } from 'node:path'
const [, , certificate, port] = process.argv
const { directives, headerOnly } = JSON.parse(readFileSync('csp.json', 'utf8'))
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg' }
const canvases = `<!doctype html><title>canvases</title><style>body{margin:0;background:#123;color:#fff;font:bold 40px sans-serif}canvas{width:260px;height:160px;margin:10px}</style>Words
<p><canvas id=a></canvas><canvas id=b></canvas><canvas id=c></canvas><canvas id=d></canvas><p>red: WebGL 2, still. green: 2D. blue: WebGL 2, each frame. yellow: WebGL 2 as the site asks for it
<script>
const clear = (id, options, colour, always) => { const gl = document.getElementById(id).getContext('webgl2', options); const draw = () => { gl.clearColor(...colour, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (always) requestAnimationFrame(draw) }; draw() }
clear('a', {}, [1, 0, 0]); const two = document.getElementById('b').getContext('2d'); two.fillStyle = '#0c0'; two.fillRect(0, 0, 999, 999)
clear('c', {}, [0, 0.2, 1], true); clear('d', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }, [1, 0.9, 0], true)
</script>`
createServer({ key: readFileSync(join(certificate, 'key.pem')), cert: readFileSync(join(certificate, 'cert.pem')) }, (request, response) => {
  const path = new URL(request.url, 'http://x').pathname
  if (path === '/canvases') return response.writeHead(200, { 'content-type': 'text/html' }).end(canvases)
  const file = join('dist', extname(path) ? path : join(path, 'index.html'))
  if (!existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? '', 'content-security-policy': [...directives, ...headerOnly].join('; ') }).end(readFileSync(file))
}).listen(Number(port), '127.0.0.1')
