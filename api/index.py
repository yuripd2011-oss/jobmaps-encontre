from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlsplit

from lib.app import ROUTES, handle, respond


class handler(BaseHTTPRequestHandler):
    def dispatch(self):
        request = urlsplit(self.path)
        route = request.path.removeprefix('/api/')
        if request.path in ('/api', '/api/', '/api/index'):
            route = parse_qs(request.query).get('jobmaps_route', [''])[0]
        if route not in ROUTES:
            return respond(self, 404, {'error': 'Rota n\u00e3o encontrada.'})
        self.path = '/api/' + route
        handle(self)

    do_GET = dispatch
    do_POST = dispatch
