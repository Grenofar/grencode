"""Faux serveur compatible OpenAI, pour essayer l'app sans vraie IA.

python3 essais/faux_serveur.py PORT DOSSIER [CLE]
Un message qui contient OUTIL crée DOSSIER/salut.txt ; ETAPES enchaîne des actions ; LONG écrit longtemps ; PROPOSE finit par une proposition ;
SUITE [["outil", {arguments}], ...] appelle ces outils dans l'ordre.
"""
import json, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
PORT, DOSSIER, CLE = int(sys.argv[1]), sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else None)

class Serveur(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def refuse(self, code):
        self.send_response(code); self.send_header('Content-Length', '0'); self.end_headers()
    def permis(self): return CLE is None or self.headers.get('Authorization') == 'Bearer ' + CLE
    def do_GET(self):
        if not self.permis(): return self.refuse(401)
        if not self.path.endswith('/models'): return self.refuse(404)
        b = json.dumps({'object': 'list', 'data': [{'id': 'faux-modele', 'object': 'model'}]}).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        corps = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if not self.permis(): return self.refuse(401)
        with open(DOSSIER + '/../recu.jsonl', 'a') as f: f.write(json.dumps(corps) + '\n')
        if not corps.get("stream"):
            b = json.dumps({"choices": [{"message": {"role": "assistant", "content": "Une boutique avec un bouton Payer caché."}}]}).encode(); self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b); return
        m = corps['messages']; dernier = m[-1]; texte = json.dumps(dernier, ensure_ascii=False); tout = json.dumps(m, ensure_ascii=False)
        self.send_response(200); self.send_header('Content-Type', 'text/event-stream'); self.send_header('Connection', 'close'); self.end_headers()
        def ev(delta, fin=None, **k):
            d = {'id': 'x', 'object': 'chat.completion.chunk', 'created': 1, 'model': 'faux-modele', 'choices': [{'index': 0, 'delta': delta, 'finish_reason': fin}], **k}
            self.wfile.write(f'data: {json.dumps(d)}\n\n'.encode()); self.wfile.flush()
        def outil(nom, args): ev({'tool_calls': [{'index': 0, 'id': f'o{len(m)}', 'type': 'function', 'function': {'name': nom, 'arguments': json.dumps(args)}}]})
        try:
            fin = 'stop'
            if 'ETAPES' in tout and 'pendant ton travail' not in tout and sum(x['role'] == 'tool' for x in m) < 6:
                time.sleep(.6); outil('write_file', {'file_path': f'{DOSSIER}/etape{len(m)}.txt', 'content': 'x'}); fin = 'tool_calls'
            elif (suite := next((x for x in reversed(m) if x['role'] == 'user' and 'SUITE [[' in json.dumps(x['content'])), None)) and (faits := sum(x['role'] == 'tool' for x in m[m.index(suite):])) < len(plan := json.JSONDecoder().raw_decode((c := suite['content'] if isinstance(suite['content'], str) else ' '.join(p.get('text', '') for p in suite['content']))[c.index('SUITE [[') + 6:])[0]):
                outil(*plan[faits]); fin = 'tool_calls'
            elif dernier['role'] == 'user' and 'OUTIL' in texte:
                ev({'role': 'assistant', 'content': 'Je crée le fichier.'}); outil('write_file', {'file_path': DOSSIER + '/salut.txt', 'content': 'bonjour\n'}); fin = 'tool_calls'
            elif dernier['role'] == 'user' and 'PROPOSE' in texte:
                for mot in 'C\'est fait.\n\n<suite>Ajoute un bouton pour couper le son</suite>'.split(' '): ev({'content': mot + ' '}); time.sleep(.04)
            elif dernier['role'] == 'user' and 'LONG' in texte:
                for i in range(400): ev({'content': f'mot{i} '}); time.sleep(.05)
            else:
                for mot in 'Voici la **réponse** avec du `code`.\n\n- un\n- deux\n'.split(' '): ev({'content': mot + ' '}); time.sleep(.04)
            ev({}, fin)
            usage = {'prompt_tokens': 12000, 'completion_tokens': 42, 'total_tokens': 12042, 'prompt_tokens_details': {'cached_tokens': 9000}}
            self.wfile.write(('data: ' + json.dumps({'id': 'x', 'object': 'chat.completion.chunk', 'created': 1, 'model': 'faux-modele', 'choices': [], 'usage': usage}) + '\n\ndata: [DONE]\n\n').encode())
        except BrokenPipeError: pass
        self.close_connection = True

ThreadingHTTPServer(('127.0.0.1', PORT), Serveur).serve_forever()
