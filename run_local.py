from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from lib.app import handle
class Local(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(Path(__file__).parent/'public'),**kw)
    def do_GET(self):
        if self.path.startswith('/api/'): return handle(self)
        return super().do_GET()
    do_POST=handle
if __name__=='__main__':
    print('Abra http://localhost:8000'); ThreadingHTTPServer(('127.0.0.1',8000),Local).serve_forever()
