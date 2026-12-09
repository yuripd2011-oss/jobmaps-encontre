import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from lib.db import connection
try:
    with connection(False) as conn:
        cur = conn.cursor()
        for statement in (ROOT / 'database/schema.sql').read_text(encoding='utf-8').split(';'):
            if statement.strip(): cur.execute(statement)
        conn.commit()
        cur.execute('SHOW TABLES FROM jobmaps')
        for row in cur.fetchall(): print(row[0])
        cur.close()
    print('Banco JobMaps preparado!')
except Exception as e:
    print('Erro:', e)
    sys.exit(1)
