// Evaluate JS in a specific CDP target (matched by url substring).
//   node cdp-eval-target.mjs overlay.html "<expression>"
const match = process.argv[2];
const expr = process.argv.slice(3).join(" ");
const list = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = list.find((t) => (t.url || "").includes(match));
if (!page) {
  console.error("no target matching", match, "have:", list.map((t) => t.url));
  process.exit(1);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
const reply = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("timeout")), 15000);
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id === 1) {
      clearTimeout(timer);
      resolve(m);
    }
  };
  ws.send(
    JSON.stringify({
      id: 1,
      method: "Runtime.evaluate",
      params: { expression: expr, awaitPromise: true, returnByValue: true },
    })
  );
});
ws.close();
if (reply.result?.exceptionDetails) {
  console.log("EXCEPTION:", JSON.stringify(reply.result.exceptionDetails.exception?.description));
} else {
  console.log(JSON.stringify(reply.result?.result?.value ?? reply.result, null, 1));
}
