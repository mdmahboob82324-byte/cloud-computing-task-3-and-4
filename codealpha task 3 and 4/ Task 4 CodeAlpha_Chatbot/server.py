import csv, os, time
from flask import Flask, jsonify, request, send_from_directory
from chatbot import Chatbot

app = Flask(__name__, static_folder="static")
bot = Chatbot()
LOG = os.environ.get("CHAT_LOG", "chat_log.csv")

@app.after_request
def cors(r):  # lets the widget be embedded on any website; restrict origin in production
    r.headers["Access-Control-Allow-Origin"] = os.environ.get("ALLOWED_ORIGIN", "*")
    r.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return r

@app.post("/chat")
def chat():
    msg = str((request.get_json(silent=True) or {}).get("message", "")).strip()[:300]
    if not msg: return jsonify(error="message required"), 400
    res = bot.reply(msg)
    with open(LOG, "a", newline="", encoding="utf-8") as f:   # log for engagement analysis / retraining
        csv.writer(f).writerow([int(time.time()), msg, res["tag"], res["confidence"]])
    return jsonify(res)

@app.route("/chat", methods=["OPTIONS"])
def pre(): return "", 204

@app.get("/")
def demo(): return send_from_directory("static", "index.html")

@app.get("/widget.js")
def widget(): return send_from_directory("static", "widget.js")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5003)))
