const http = require("http");

const PORT = process.env.PORT || 3000;
const ALLOWED_HOSTS = new Set([
  "api.torob.com",
  "torob.com",
  "www.technolife.com",
  "technolife.com",
]);

const SAFE_HEADERS = [
  "user-agent",
  "accept",
  "accept-language",
  "content-type",
  "origin",
  "referer",
  "sec-ch-ua",
  "sec-ch-ua-mobile",
  "sec-ch-ua-platform",
  "sec-fetch-dest",
  "sec-fetch-mode",
  "sec-fetch-site",
];

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  const target = reqUrl.searchParams.get("url");

  if (!target) {
    res.writeHead(200, { "content-type": "text/plain" });
    return res.end("Relay OK");
  }

  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    res.writeHead(400, { "content-type": "application/json" });
    return res.end(JSON.stringify({ error: "Invalid url" }));
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    res.writeHead(403, { "content-type": "application/json" });
    return res.end(JSON.stringify({ error: "Host not allowed" }));
  }

  const headers = {};
  for (const h of SAFE_HEADERS) {
    if (req.headers[h]) headers[h] = req.headers[h];
  }

  const init = { method: req.method, headers, redirect: "follow" };
  if (req.method !== "GET" && req.method !== "HEAD") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    init.body = Buffer.concat(chunks);
  }

  try {
    const upstream = await fetch(parsed.toString(), init);
    const buf = Buffer.from(await upstream.arrayBuffer());
    const ct = upstream.headers.get("content-type") || "application/octet-stream";
    res.writeHead(upstream.status, { "content-type": ct });
    res.end(buf);
  } catch (err) {
    res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: String(err?.message || err) }));
  }
});

server.listen(PORT, () => console.log(`Relay listening on ${PORT}`));
