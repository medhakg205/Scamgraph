import { createServer } from 'node:http'

const origin = 'http://127.0.0.1:4174'
const scenarios = new Map([
  ['/suspicious', { known: false, level: 'suspicious', score: 55 }],
  ['/dangerous', { known: true, level: 'dangerous', score: 82 }],
  ['/low', { known: false, level: 'low', score: 15 }],
])
const page = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>ScamGraph cybersecurity test</title>
<style>body{font:1.125rem system-ui;max-width:42rem;margin:4rem auto;padding:0 1rem;line-height:1.6}a{color:#115e80}</style>
<h1>ScamGraph cybersecurity test</h1>
<p>Fictional local demonstration. This page collects no personal information and accepts no payments. Its assessment responses are labelled fixtures.</p>
<nav aria-label="Fixture scenarios"><ul>
<li><a href="/suspicious">Previously unseen, suspicious</a></li>
<li><a href="/dangerous">Previously reported, dangerous</a></li>
<li><a href="/low">Previously unseen, low risk</a></li>
<li><a href="/unavailable">Assessment service unavailable</a></li>
</ul></nav></html>`

createServer((request, response) => {
  const requestUrl = new URL(request.url, origin)
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end()
    return
  }
  if (requestUrl.pathname === '/check') {
    const target = requestUrl.searchParams.get('url')
    const scenario = [...scenarios.keys()].find(path => origin + path === target)
    if (!scenario) {
      response.writeHead(503).end()
      return
    }
    const result = scenarios.get(scenario)
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    response.end(JSON.stringify({
      url: target,
      ...result,
      reasons: [`Fictional ${result.level} test fixture. This result was assigned for the demonstration.`],
    }))
    return
  }
  if (requestUrl.pathname === '/' || requestUrl.pathname === '/unavailable' || scenarios.has(requestUrl.pathname)) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(page)
    return
  }
  response.writeHead(404).end()
}).listen(4174, '127.0.0.1', () => console.log(`ScamGraph fictional test fixture at ${origin}`))
