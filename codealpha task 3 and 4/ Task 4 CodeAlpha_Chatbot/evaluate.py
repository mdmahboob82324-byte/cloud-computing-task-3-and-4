"""Accuracy test: unseen questions (not in training patterns) -> expected intent."""
from chatbot import Chatbot
TEST = [("hey", "greeting"), ("good afternoon hello", "greeting"), ("ok bye", "goodbye"), ("thank you so much", "thanks"),
 ("how many days for delivery", "shipping"), ("is shipping free", "shipping"), ("where is my package", "order_tracking"),
 ("track order status please", "order_tracking"), ("i want to return this item", "returns"), ("how do i get a refund", "returns"),
 ("do you take upi payments", "payment"), ("can i pay with card", "payment"), ("cash on delivery", "payment"),
 ("please cancel my order", "cancel"), ("any coupon codes", "offers"), ("is there a sale", "offers"),
 ("customer support number", "contact"), ("i need a human agent", "contact"), ("what time do you open", "hours"),
 ("are you open on sunday", "hours"), ("what is the capital of france", None), ("tell me a joke", None)]
if __name__ == "__main__":
    bot = Chatbot(); ok = 0
    for q, exp in TEST:
        tag, conf = bot.predict(q); good = tag == exp; ok += good
        if not good: print(f"MISS: {q!r} -> {tag} ({conf:.2f}), expected {exp}")
    print(f"Accuracy: {ok}/{len(TEST)} = {ok/len(TEST):.0%}")
