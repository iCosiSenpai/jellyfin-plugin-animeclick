#!/usr/bin/env python3
"""Feasibility probe for "Connetti a ChatGPT" (Sign in with ChatGPT, direct open-source flow).

The plugin runs on a server (often a NAS) while the browser runs on another computer, so the
loopback redirect of the sign-in never reaches the plugin. This probe tests the way around that
the plugin would use: the user opens the sign-in address, the browser ends on a 127.0.0.1 page
that does not open, and the user pastes that address back. Run it on the server, not on the PC:

    python3 tools/chatgpt_signin_probe.py start     # prints the address to open in the browser
    python3 tools/chatgpt_signin_probe.py finish '<address of the page that did not open>'

`finish` exchanges the code, lists the models of the account, translates one sentence through
the Responses API and tries one token refresh. Tokens are never printed or kept: the pending
sign-in (PKCE verifier, state) lives in a private file that `finish` deletes.

Docs: https://developers.openai.com/siwc/token-sharing-open-source
"""
import base64
import hashlib
import json
import os
import pathlib
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid

AUTHORIZE = "https://auth.openai.com/api/accounts/authorize"
TOKEN = "https://auth.openai.com/api/accounts/oauth/token"
API = "https://api.openai.com/v1"
REDIRECT = "http://127.0.0.1:1455/auth/callback"
SCOPE = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct"
STATE_FILE = pathlib.Path.home() / ".cache" / "animeclick-chatgpt-probe.json"


def b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def start():
    verifier = b64url(secrets.token_bytes(48))
    pending = {
        "verifier": verifier,
        "state": secrets.token_urlsafe(24),
        "nonce": secrets.token_urlsafe(24),
        "host": "urn:uuid:" + str(uuid.uuid4()),
    }
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.touch(mode=0o600)
    STATE_FILE.write_text(json.dumps(pending))
    query = urllib.parse.urlencode({
        "client_id": "dynamic_agent_client",
        "agent_name_hint": "AnimeClick per Jellyfin",
        "ext_agent_host_id": pending["host"],
        "response_type": "code",
        "redirect_uri": REDIRECT,
        "scope": SCOPE,
        "resource": API,
        "state": pending["state"],
        "nonce": pending["nonce"],
        "code_challenge_method": "S256",
        "code_challenge": b64url(hashlib.sha256(verifier.encode()).digest()),
    }, quote_via=urllib.parse.quote)
    print("1. Apri questo indirizzo nel browser e accedi a ChatGPT:\n")
    print(f"   {AUTHORIZE}?{query}\n")
    print("2. Alla fine il browser apre una pagina 127.0.0.1 che non si carica: è normale.")
    print("   Copia l'indirizzo completo dalla barra e lancia:")
    print("   python3 tools/chatgpt_signin_probe.py finish '<indirizzo>'")


def request(url, data=None, token=None, form=False):
    headers = {"Accept": "application/json"}
    body = None
    if data is not None and form:
        body = urllib.parse.urlencode(data).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    elif data is not None:
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(url, data=body, headers=headers, method="POST" if body else "GET")
    try:
        return urllib.request.urlopen(req, timeout=120)
    except urllib.error.HTTPError as error:
        detail = error.read().decode(errors="replace")[:600]
        sys.exit(f"   ✗ {url} → HTTP {error.code}: {detail}")


def finish(pasted):
    if not STATE_FILE.exists():
        sys.exit("Nessun accesso in corso: lancia prima `start`.")
    pending = json.loads(STATE_FILE.read_text())
    STATE_FILE.unlink()
    params = urllib.parse.parse_qs(urllib.parse.urlsplit(pasted.strip()).query)
    if "error" in params:
        sys.exit(f"Accesso rifiutato: {params['error'][0]}")
    if params.get("state", [""])[0] != pending["state"]:
        sys.exit("Lo stato non coincide: l'indirizzo non è quello di questo accesso.")
    code = params.get("code", [""])[0]
    client_id = params.get("client_id", [""])[0]
    print(f"✓ Codice ricevuto; client_id emesso: {'sì' if client_id else 'NO (manca nel ritorno)'}")
    if not code or not client_id:
        sys.exit("Mancano code o client_id: il flusso non è utilizzabile così.")

    with request(TOKEN, {
        "grant_type": "authorization_code", "client_id": client_id, "code": code,
        "code_verifier": pending["verifier"], "redirect_uri": REDIRECT, "resource": API,
    }, form=True) as response:
        tokens = json.load(response)
    print(f"✓ Scambio del codice riuscito dal server (scade in {tokens.get('expires_in')} s, "
          f"refresh token: {'sì' if tokens.get('refresh_token') else 'no'}, scope: {tokens.get('scope')})")
    access = tokens["access_token"]

    with request(API + "/models", token=access) as response:
        models = [m.get("slug") for m in json.load(response).get("models", []) if m.get("visibility") == "list"]
    print(f"✓ Modelli dell'account: {', '.join(models) or '(nessuno)'}")
    if not models:
        sys.exit("Nessun modello disponibile: il piano non consente l'uso fuori da ChatGPT?")

    with request(API + "/responses", {
        "model": models[0],
        "instructions": "Traduci in italiano il testo dell'utente. Rispondi solo con la traduzione.",
        "input": [{"role": "user", "content": "A boy who wants to become the strongest wizard sets out on a journey."}],
        "store": False, "stream": True,
    }, token=access) as response:
        text, final = [], None
        for raw in response:
            line = raw.decode(errors="replace").strip()
            if not line.startswith("data:"):
                continue
            payload = line[5:].strip()
            if payload == "[DONE]":
                break
            event = json.loads(payload)
            kind = event.get("type")
            if kind == "response.output_text.delta":
                text.append(event.get("delta", ""))
            elif kind in ("response.completed", "response.failed", "response.incomplete", "error"):
                final = event
                break
    status = (final or {}).get("type")
    if status != "response.completed":
        sys.exit(f"   ✗ Traduzione non completata: {json.dumps(final)[:600]}")
    print(f"✓ Traduzione ({models[0]}): {''.join(text).strip()}")

    if tokens.get("refresh_token"):
        with request(TOKEN, {
            "grant_type": "refresh_token", "client_id": client_id, "refresh_token": tokens["refresh_token"],
        }, form=True) as response:
            renewed = json.load(response)
        print(f"✓ Rinnovo riuscito (nuovo refresh token: {'sì' if renewed.get('refresh_token') else 'no'})")
    print("\nTutto funziona: il pulsante «Connetti a ChatGPT» si può costruire.")
    print("Puoi scollegare la prova da ChatGPT → Impostazioni → Sicurezza e accesso → Connessioni.")


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "start":
        start()
    elif len(sys.argv) == 3 and sys.argv[1] == "finish":
        finish(sys.argv[2])
    else:
        sys.exit(__doc__)
