from http.server import BaseHTTPRequestHandler
from lib.app import handle
class handler(BaseHTTPRequestHandler):
    do_GET = handle
    do_POST = handle
