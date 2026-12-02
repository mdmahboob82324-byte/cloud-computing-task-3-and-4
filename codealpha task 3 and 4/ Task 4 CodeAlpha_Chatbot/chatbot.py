"""Retrieval-based chatbot: TF-IDF + cosine similarity over predefined patterns (pure Python)."""
import json, math, random, re, os
from collections import Counter

STOP = {"what","how","when","where","which","your","with","this","that","please","a","an","the","is","are","to","of","do","i","my","me","you","it","in","on","for","and","can","am","be"}
FALLBACK = "Sorry, I didn't quite get that. Could you rephrase, or type 'agent' to talk to a human?"

def tokenize(text):
    words = re.findall(r"[a-z0-9]+", text.lower())
    out = []
    for w in words:
        if w in STOP: continue
        for suf in ("ing", "es", "s"):          # light stemming: shipping -> shipp, orders -> order
            if len(w) > len(suf) + 2 and w.endswith(suf): w = w[:-len(suf)]; break
        out.append(w)
    return out

class Chatbot:
    def __init__(self, path=None, threshold=0.30):
        path = path or os.path.join(os.path.dirname(os.path.abspath(__file__)), "intents.json")
        self.threshold = threshold
        with open(path, encoding="utf-8") as f:
            raw_intents = json.load(f)["intents"]
        self.intents = {i["tag"]: i["responses"] for i in raw_intents}
        self.docs = [(i["tag"], tokenize(p)) for i in raw_intents for p in i["patterns"]]
        n = len(self.docs); df = Counter(t for _, toks in self.docs for t in set(toks))
        self.idf = {t: math.log((1 + n) / (1 + c)) + 1 for t, c in df.items()}
        self.vecs = [(tag, self._vec(toks)) for tag, toks in self.docs]

    def _vec(self, toks):
        tf = Counter(toks); v = {t: c * self.idf[t] for t, c in tf.items() if t in self.idf}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1.0
        return {t: x / norm for t, x in v.items()}

    def predict(self, text):
        q = self._vec(tokenize(text))
        best_tag, best = None, 0.0
        for tag, v in self.vecs:
            s = sum(w * v.get(t, 0) for t, w in q.items())
            if s > best: best_tag, best = tag, s
        return (best_tag, best) if best >= self.threshold else (None, best)

    def reply(self, text):
        if text.strip().lower() == "agent":
            return {"tag": "contact", "confidence": 1.0, "reply": random.choice(self.intents["contact"])}
        tag, conf = self.predict(text)
        msg = random.choice(self.intents[tag]) if tag else FALLBACK
        return {"tag": tag or "fallback", "confidence": round(conf, 2), "reply": msg}


if __name__ == "__main__":
    bot = Chatbot()
    print("ShopEase Chatbot (type 'quit' to exit)")
    while True:
        try:
            user_msg = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not user_msg:
            continue
        if user_msg.lower() in ("quit", "exit"):
            break
        res = bot.reply(user_msg)
        print(f"Bot [{res['tag']} {res['confidence']}]: {res['reply']}")
