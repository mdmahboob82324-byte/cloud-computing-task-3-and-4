import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from chatbot import Chatbot
from evaluate import TEST
import server

class T(unittest.TestCase):
    bot = Chatbot()
    def test_accuracy_at_least_85_percent(self):
        ok = sum(self.bot.predict(q)[0] == e for q, e in TEST)
        self.assertGreaterEqual(ok / len(TEST), 0.85)
    def test_out_of_scope_falls_back(self): self.assertEqual(self.bot.reply("what is quantum physics")["tag"], "fallback")
    def test_agent_keyword(self): self.assertEqual(self.bot.reply("agent")["tag"], "contact")
    def test_api(self):
        server.LOG = os.devnull
        c = server.app.test_client()
        self.assertEqual(c.post("/chat", json={"message": "track my order"}).get_json()["tag"], "order_tracking")
        self.assertEqual(c.post("/chat", json={}).status_code, 400)
        with c.get("/widget.js") as r:
            self.assertEqual(r.status_code, 200)

if __name__ == "__main__": unittest.main()
