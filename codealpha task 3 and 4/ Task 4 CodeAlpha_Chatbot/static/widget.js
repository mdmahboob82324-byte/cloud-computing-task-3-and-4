/* Embed on any site: <script src="https://YOUR-SERVER/widget.js" data-api="https://YOUR-SERVER"></script> */
(function () {
  const api = (document.currentScript.dataset.api || "") + "/chat";
  const css = document.createElement("style");
  css.textContent = `#cb-btn{position:fixed;right:20px;bottom:20px;width:56px;height:56px;border-radius:50%;border:0;background:#0b5fff;color:#fff;font-size:26px;cursor:pointer;z-index:9999}
  #cb-box{position:fixed;right:20px;bottom:90px;width:320px;height:420px;background:#fff;border:1px solid #ccc;border-radius:10px;display:none;flex-direction:column;font:14px system-ui;z-index:9999;box-shadow:0 4px 16px #0003}
  #cb-head{background:#0b5fff;color:#fff;padding:10px;border-radius:10px 10px 0 0;font-weight:600}
  #cb-msgs{flex:1;overflow:auto;padding:10px}.cb-m{margin:6px 0;padding:8px 10px;border-radius:8px;max-width:85%}
  .cb-u{background:#0b5fff;color:#fff;margin-left:auto}.cb-b{background:#eef1f6}
  #cb-row{display:flex;border-top:1px solid #ddd}#cb-in{flex:1;border:0;padding:10px;outline:0}#cb-send{border:0;background:none;color:#0b5fff;font-weight:700;padding:0 12px;cursor:pointer}`;
  document.head.appendChild(css);
  document.body.insertAdjacentHTML("beforeend",
   `<button id="cb-btn" aria-label="Open chat">💬</button><div id="cb-box"><div id="cb-head">ShopEase Assistant</div>
    <div id="cb-msgs"></div><div id="cb-row"><input id="cb-in" placeholder="Type your question..."><button id="cb-send">Send</button></div></div>`);
  const $ = id => document.getElementById(id), msgs = $("cb-msgs");
  const add = (t, c) => { const d = document.createElement("div"); d.className = "cb-m " + c; d.textContent = t; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; };
  $("cb-btn").onclick = () => { const b = $("cb-box"); b.style.display = b.style.display === "flex" ? "none" : "flex";
    if (!msgs.children.length) add("Hi! Ask me about orders, shipping, returns or payments.", "cb-b"); };
  async function send() {
    const t = $("cb-in").value.trim(); if (!t) return; $("cb-in").value = ""; add(t, "cb-u");
    try { const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: t }) });
      add((await r.json()).reply || "Something went wrong.", "cb-b"); } catch (e) { add("Connection problem. Please try again.", "cb-b"); }
  }
  $("cb-send").onclick = send; $("cb-in").onkeydown = e => { if (e.key === "Enter") send(); };
})();
