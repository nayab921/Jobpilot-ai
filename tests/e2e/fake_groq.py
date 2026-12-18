"""Fake Groq: first cover-letter reply invents Kubernetes (to test the fact check), later replies are honest.
Set MODE=always_bad to make every reply invent a skill.
Application answers come back as JSON: "why_company" invents Kubernetes, the other two are honest.
Mock interview reviews score every answer 7 (14 for the first, to test clamping) and add a summary.
CV import returns cv_fixture.json with its own section order and a "Work History" heading; a role CV reply has an honest summary, a project order and two ideas."""
import json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
CALLS = {"n": 0}
FIXTURE = json.dumps({**json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "cv_fixture.json"))),
    "layout": {"order": ["summary", "education", "experience", "projects", "skills", "extras"], "titles": {"experience": "Work History"}}})
ROLE = json.dumps({
    "summary": "Software engineer who builds React and Python apps, ready for this role. (fake AI)",
    "projectOrder": ["DocuMind: Chat with your PDFs (RAG Application)", "Zarkhez: AI-Driven Irrigation Web Ecosystem"],
    "suggestions": [
        {"name": "Realtime Chat App", "tech": ["Next.js", "WebSockets"], "bullets": ["Live chat with rooms."], "why": "Shows realtime frontend work."},
        {"name": "Design System", "tech": ["React", "Storybook"], "bullets": ["Reusable UI kit."], "why": "Frontend roles value this."},
    ],
})
BAD = "Dear Hiring Team,\n\nI have three years of Kubernetes experience and love React.\n\nKind regards,\nSara Example"
GOOD = ("Dear Hiring Team,\n\nI'm applying for this role. I built DocuMind, a RAG app with FastAPI and Python, and "
        "cut its memory from 679 MB to 152 MB.\n\nI also built the Zarkhez dashboard with React and Tailwind.\n\n"
        "Kind regards,\nSara Example")
ANSWERS = json.dumps({
    "about": "I'm a software engineering graduate who builds full-stack AI apps with Python and React. (fake AI)",
    "why_company": "I have run Kubernetes clusters in production and want to do that here.",
    "why_role": "I built DocuMind, a RAG app with FastAPI and Python, so this role fits what I do. (fake AI)",
})
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert self.headers["Authorization"] == "Bearer gsk_fake"
        CALLS["n"] += 1
        system = body["messages"][0]["content"]
        bad = os.environ.get("MODE") == "always_bad" or "Do NOT mention" not in system
        if "turn the text of a CV into JSON" in system:
            text = FIXTURE
        elif "shape their CV for one target role" in system:
            text = ROLE
        elif "interview coach" in system:
            n = body["messages"][1]["content"].count("<answer>")
            items = [{"score": 14 if i == 0 else 7, "strengths": ["Clear and direct. (fake AI)"], "improve": ["Add a result."]} for i in range(n)]
            text = json.dumps({"items": items, "summary": "Solid practice round. (fake AI review)"})
        else:
            text = ANSWERS if "job application questions" in system else BAD if bad else GOOD
        data = json.dumps({"choices": [{"message": {"content": text}}]}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)
ThreadingHTTPServer(("127.0.0.1", 54400), H).serve_forever()
