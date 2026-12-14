// Independent ClamAV worker skeleton (no budget: self-hosted clamd).
// Run beside a clamd daemon:  CLAMD_HOST=127.0.0.1 CLAMD_PORT=3310 \
//   CLAMAV_WORKER_TOKEN=... node workers/clamav/worker.mjs
// POST /scan (octet-stream) -> {status:"CLEAN"|"INFECTED"|"ERROR",detail}
// Files are streamed to clamd via INSTREAM and never written to disk.
import { createServer } from "node:http";
import { connect } from "node:net";

const PORT = Number(process.env.PORT || 8787);
const CLAMD_HOST = process.env.CLAMD_HOST || "127.0.0.1";
const CLAMD_PORT = Number(process.env.CLAMD_PORT || 3310);
const TOKEN = process.env.CLAMAV_WORKER_TOKEN || "";
const MAX_BYTES = 25 * 1024 * 1024;

function scan(buffer) {
  return new Promise((resolve) => {
    const socket = connect(CLAMD_PORT, CLAMD_HOST);
    let reply = "";
    socket.on("data", (d) => { reply += d.toString(); });
    socket.on("error", () => resolve({ status: "ERROR", detail: "clamd unreachable" }));
    socket.on("end", () => {
      if (reply.includes("FOUND")) resolve({ status: "INFECTED", detail: reply.trim() });
      else if (reply.includes("OK")) resolve({ status: "CLEAN", detail: "" });
      else resolve({ status: "ERROR", detail: reply.trim() || "unknown clamd reply" });
    });
    socket.write("zINSTREAM\0");
    const header = Buffer.alloc(4);
    header.writeUInt32BE(buffer.length);
    socket.write(header);
    socket.write(buffer);
    socket.write(Buffer.alloc(4));
  });
}

createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
  if (req.method === "GET" && req.url === "/health") return send(200, { ok: true });
  if (req.method !== "POST" || req.url !== "/scan") return send(404, { status: "ERROR", detail: "not found" });
  if (TOKEN && req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { status: "ERROR", detail: "unauthorized" });
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > MAX_BYTES) return send(413, { status: "ERROR", detail: "file too large" }); chunks.push(chunk); }
  return send(200, await scan(Buffer.concat(chunks)));
}).listen(PORT, () => console.log(`clamav worker on ${PORT}`));
