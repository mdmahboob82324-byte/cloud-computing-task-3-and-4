# CodeAlpha_Chatbot
Retrieval-based customer-support chatbot for an online store (CodeAlpha Task 4).

## How it works
1. `intents.json`: predefined input patterns and responses for 11 intents (greeting, shipping, returns, payment, ...).
2. `chatbot.py`: tokenises text, applies light stemming, builds TF-IDF vectors for every pattern, and answers with the intent whose pattern has the highest cosine similarity. Below a 0.30 confidence threshold it falls back and offers a human agent.
3. `server.py`: Flask API (`POST /chat`) that returns the reply instantly and logs every question to `chat_log.csv`.
4. `static/widget.js`: floating chat widget. Add one line to any website:
   `<script src="https://YOUR-SERVER/widget.js" data-api="https://YOUR-SERVER"></script>`

## Run
```
pip install flask
python server.py          # open http://localhost:5000
python evaluate.py        # accuracy on unseen test questions
python -m unittest discover -s tests -v
```

## Optimise and test
- `evaluate.py` measures accuracy on questions that are not in the training patterns, including out-of-scope ones that must fall back.
- Improve it by reading `chat_log.csv`: low-confidence and fallback rows show what customers ask that the bot misses. Add those as new patterns in `intents.json` and re-run the evaluation.
- Engagement ideas: quick-reply buttons, 'was this helpful?' feedback, and agent handoff (type `agent`).

## Customise for another business
Edit `intents.json` only. No code changes are needed.

## Limits
The bot only understands topics in `intents.json`. For a generative upgrade, send fallback questions to an LLM API.
