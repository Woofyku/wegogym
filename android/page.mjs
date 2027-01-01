// Évalue une expression dans la page ouverte par Chrome sur le téléphone simulé (adb forward tcp:9222).
const pages = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = pages.find((p) => p.type === 'page' && p.url.includes('gym.woofyku.wf'));
if (!page) throw new Error(`page absente : ${pages.map((p) => p.url).join(' ')}`);
const ws = new WebSocket(page.webSocketDebuggerUrl);
const send = (id, method, params = {}) => ws.send(JSON.stringify({ id, method, params }));
const ask = () => send(1, 'Runtime.evaluate', { expression: process.argv[2], awaitPromise: true, returnByValue: true });
ws.onopen = () => {
  if (!process.argv[3]) return ask();
  // avec un second argument : il s'exécute avant la page, qu'on recharge, et on lit le résultat ensuite
  send(2, 'Page.enable');
  send(3, 'Page.addScriptToEvaluateOnNewDocument', { source: process.argv[3] });
  send(4, 'Page.reload');
  setTimeout(ask, 9000);
};
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id !== 1) return;
  console.log('PAGE', m.result.result.value ?? JSON.stringify(m.result));
  process.exit(0);
};
setTimeout(() => process.exit(1), 25000);
