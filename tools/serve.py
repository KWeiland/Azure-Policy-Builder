"""Lokaler Webserver für den Azure Policy Builder – ohne Browser-Caching,
damit nach Änderungen immer die aktuellen Dateien geladen werden.
Aufruf: python tools/serve.py [port]"""
import http.server
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('Expires', '0')
        super().end_headers()


if __name__ == '__main__':
    with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), NoCacheHandler) as httpd:
        print(f'Azure Policy Builder läuft auf http://localhost:{PORT}  (Beenden: Strg+C oder Fenster schließen)')
        httpd.serve_forever()
