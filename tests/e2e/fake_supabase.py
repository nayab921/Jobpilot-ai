"""A tiny fake of Supabase Auth (GoTrue) + REST, just enough to drive the app's auth flows in a browser.
E-mails are not sent; their links are kept in an outbox the test reads from /_test/outbox."""
import base64, json, secrets, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

SITE = "http://localhost:3102"
USERS = {}      # email -> dict(id, password, confirmed)
TOKENS = {}     # token_hash -> (email, type)
ACCESS = {}     # access_token -> email
OUTBOX = []
CODES = {}      # email -> 6-digit code


def b64(d):
    return base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()


def user_obj(email):
    u = USERS[email]
    return {"id": u["id"], "aud": "authenticated", "role": "authenticated", "email": email,
            "email_confirmed_at": "2026-12-13T00:00:00Z" if u["confirmed"] else None,
            "app_metadata": {"provider": "email"}, "user_metadata": u.get("meta", {}),
            "identities": [{"id": u["id"]}], "created_at": "2026-12-13T00:00:00Z"}


def session(email):
    now = int(time.time())
    payload = {"sub": USERS[email]["id"], "email": email, "role": "authenticated", "aud": "authenticated",
               "iat": now, "exp": now + 3600, "session_id": str(uuid.uuid4())}
    token = f"{b64({'alg': 'HS256', 'typ': 'JWT'})}.{b64(payload)}.{secrets.token_urlsafe(16)}"
    ACCESS[token] = email
    return {"access_token": token, "token_type": "bearer", "expires_in": 3600, "expires_at": now + 3600,
            "refresh_token": secrets.token_urlsafe(12), "user": user_obj(email)}


def link(kind, email, next_path):
    th = secrets.token_hex(16)
    TOKENS[th] = (email, kind)
    OUTBOX.append({"to": email, "type": kind, "link": f"{SITE}/auth/callback?token_hash={th}&type={kind}&next={next_path}"})


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, body=None):
        data = b"" if body is None else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def err(self, code, error_code, msg):
        self.send(code, {"code": code, "error_code": error_code, "msg": msg})

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def bearer_email(self):
        auth = self.headers.get("Authorization", "")
        return ACCESS.get(auth.removeprefix("Bearer ").strip())

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/_test/outbox":
            return self.send(200, OUTBOX)
        if u.path == "/auth/v1/user":
            email = self.bearer_email()
            return self.send(200, user_obj(email)) if email else self.err(401, "bad_jwt", "invalid JWT")
        if u.path.startswith("/rest/v1/"):
            return self.send(200, [])
        self.send(404, {})

    def do_PUT(self):
        u = urlparse(self.path)
        if u.path == "/auth/v1/user":
            email = self.bearer_email()
            if not email:
                return self.err(401, "bad_jwt", "invalid JWT")
            b = self.body()
            if b.get("password") == USERS[email]["password"]:
                return self.err(422, "same_password", "New password should be different from the old password.")
            USERS[email]["password"] = b["password"]
            return self.send(200, user_obj(email))
        self.send(404, {})

    def do_POST(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        b = self.body()
        p = u.path
        if p == "/auth/v1/signup":
            email = b["email"]
            if email not in USERS:
                USERS[email] = {"id": str(uuid.uuid4()), "password": b["password"], "confirmed": False,
                                "meta": b.get("data", {})}
                link("signup", email, "/")
            return self.send(200, user_obj(email))
        if p == "/auth/v1/token" and q.get("grant_type") == ["password"]:
            email, pw = b.get("email"), b.get("password")
            if email not in USERS or USERS[email]["password"] != pw:
                return self.err(400, "invalid_credentials", "Invalid login credentials")
            if not USERS[email]["confirmed"]:
                return self.err(400, "email_not_confirmed", "Email not confirmed")
            return self.send(200, session(email))
        if p == "/auth/v1/verify":
            if "token_hash" in b:
                entry = TOKENS.pop(b["token_hash"], None)
                if not entry:
                    return self.err(403, "otp_expired", "Email link is invalid or has expired")
                email, _ = entry
            else:
                email = b.get("email")
                if CODES.get(email) != b.get("token"):
                    return self.err(403, "otp_expired", "Token has expired or is invalid")
                CODES.pop(email)
            USERS[email]["confirmed"] = True
            return self.send(200, session(email))
        if p == "/auth/v1/recover":
            email = b.get("email")
            if email in USERS:
                link("recovery", email, "/reset-password")
            return self.send(200, {})
        if p == "/auth/v1/otp":
            email = b.get("email")
            if email in USERS:
                CODES[email] = f"{secrets.randbelow(10**6):06d}"
                OUTBOX.append({"to": email, "type": "code", "code": CODES[email]})
            return self.send(200, {})
        if p == "/auth/v1/resend":
            email = b.get("email")
            if email in USERS and not USERS[email]["confirmed"]:
                link("signup", email, "/")
            return self.send(200, {})
        if p == "/auth/v1/logout":
            return self.send(204)
        if p.startswith("/rest/v1/"):
            return self.send(201, [])
        self.send(404, {})

    def do_DELETE(self):
        self.send(204)

    def do_PATCH(self):
        self.send(204)


ThreadingHTTPServer(("127.0.0.1", 54321), H).serve_forever()
