"""Development server for TripPlanner: python serve.py [port]

Python's http.server on Windows may send .js files as text/plain
(it reads the type from the registry) and the browser then refuses the modules.
Here the types are set explicitly.
"""
import http.server
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.webmanifest': 'application/manifest+json',
        '.svg': 'image/svg+xml',
    }

    def guess_type(self, path):
        for ext, mime in self.extensions_map.items():
            if ext and str(path).endswith(ext):
                return mime
        return super().guess_type(path)


if __name__ == '__main__':
    with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler) as httpd:
        print(f'TripPlanner su http://127.0.0.1:{PORT}/')
        httpd.serve_forever()
