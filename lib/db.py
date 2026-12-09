import os, tempfile
from pathlib import Path
from contextlib import contextmanager
import mysql.connector
from dotenv import load_dotenv
ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / '.env')
@contextmanager
def connection(database=True):
    temp = None
    conn = None
    try:
        ca = os.getenv('DB_SSL_CA')
        if ca:
            with tempfile.NamedTemporaryFile(mode='w', suffix='.pem', delete=False) as f:
                temp = f.name
                f.write(ca.replace('\\n', '\n'))
            cert = temp
        else:
            cert = str(ROOT / os.getenv('DB_SSL_CA_PATH', 'ca.pem'))
        config = dict(host=os.environ['DB_HOST'], port=int(os.environ['DB_PORT']), user=os.environ['DB_USER'], password=os.environ['DB_PASSWORD'], ssl_ca=cert, ssl_verify_cert=True, ssl_verify_identity=True, connection_timeout=10)
        if database: config['database'] = os.getenv('DB_NAME', 'jobmaps')
        conn = mysql.connector.connect(**config)
        yield conn
    finally:
        if conn: conn.close()
        if temp: os.unlink(temp)
