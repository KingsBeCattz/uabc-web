"""Private, single-request-at-a-time HTTP adapter for the schedule container."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

from solve_ortools import optimize


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/solve":
            return self.send_error(404)
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size <= 8 * 1024 * 1024:
            return self.send_error(413)
        try:
            result = optimize(json.loads(self.rfile.read(size)))
            result["engine"] = "Google OR-Tools CP-SAT"
            data = json.dumps(result).encode()
        except Exception:
            return self.send_error(500)
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", 8080), Handler).serve_forever()

