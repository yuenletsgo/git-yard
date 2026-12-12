// Sends the card's height to the surrounding page, using the iframe-resizer protocol.
const PREFIX = "[iFrameSizer]";
const card = document.querySelector(".card");
let id;
const send = (type) =>
  parent.postMessage(`${PREFIX}${id}:${Math.ceil(card.getBoundingClientRect().height)}:${innerWidth}:${type}`, "*");

addEventListener("message", ({ data }) => {
  if (id !== undefined || typeof data !== "string" || !data.startsWith(PREFIX)) return;
  id = data.slice(PREFIX.length).split(":")[0];
  send("init");
  new ResizeObserver(() => send("resize")).observe(card);
});
parent.postMessage("[iFrameResizerChild]Ready", "*");
