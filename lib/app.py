import json, os, hashlib, hmac, secrets, time, base64
from urllib.parse import urlsplit
from http.cookies import SimpleCookie
from datetime import date, time as clock_time
from decimal import Decimal, InvalidOperation
import logging
import re
from mysql.connector import Error as DatabaseError

LOGGER = logging.getLogger(__name__)
SESSION_AGE = 86400
ROUTES = {**dict.fromkeys(("health", "jobs", "panel", "session", "categories", "profile", "map-config"), "GET"), **dict.fromkeys(("login", "register", "logout", "publish", "update_profile", "apply", "save", "report", "status"), "POST")}
from lib.db import connection

def sign(payload):
    secret = os.environ.get('APP_SECRET', '').strip()
    if len(secret) < 32:
        raise RuntimeError('APP_SECRET ausente ou curto')
    return hmac.new(secret.encode(), payload.encode(), 'sha256').hexdigest()


def token(user):
    payload = base64.urlsafe_b64encode(json.dumps(
        [user['id'], int(time.time()) + SESSION_AGE, secrets.token_hex(16)]
    ).encode()).decode()
    return payload + '.' + sign(payload)


def identity(handler, run):
    cookie = SimpleCookie(handler.headers.get('Cookie', ''))
    session = cookie.get('jobmaps_session')
    if session:
        payload, _, signature = session.value.partition('.')
        if hmac.compare_digest(signature, sign(payload)):
            uid, expires, _ = json.loads(base64.urlsafe_b64decode(payload))
            if expires > time.time():
                user = run('SELECT id,nome,tipo FROM usuarios WHERE id=%s AND ativo=1', (uid,)).fetchone()
                if user and user['tipo'] in ('CANDIDATO', 'EMPRESA'):
                    return user
    raise PermissionError('Entre na sua conta.')


def password(value, salt):
    return hashlib.pbkdf2_hmac('sha256', value.encode(), bytes.fromhex(salt), 600000).hex()


def session_cookie(handler, value='', age=0):
    secure = bool(os.getenv('VERCEL')) or handler.headers.get('X-Forwarded-Proto') == 'https'
    return f'jobmaps_session={value}; Max-Age={age}; Path=/api; HttpOnly; SameSite=Strict' + ('; Secure' if secure else '')


def require(condition):
    if not condition:
        raise ValueError('Campo inválido')


def handle(h):
    cookie = None
    action = urlsplit(h.path).path.removeprefix('/api/')
    method = h.command
    try:
        if action not in ROUTES:
            return respond(h, 404, {'error': 'Rota não encontrada.'})
        if method != ROUTES[action]:
            return respond(h, 405, {'error': 'Método não permitido.'}, allow=ROUTES[action])
        if method == 'POST' and h.headers.get('Sec-Fetch-Site') in ('cross-site', 'same-site'):
            return respond(h, 403, {'error': 'Origem da solicitação inválida.'})
        n = int(h.headers.get('Content-Length', 0))
        require(0 <= n <= 65536)
        if method == 'POST' and h.headers.get_content_type() != 'application/json':
            return respond(h, 415, {'error': 'Envie dados no formato JSON.'})
        b = json.loads(h.rfile.read(n)) if n else {}
        require(isinstance(b, dict))
        if action == 'map-config':
            public_token = os.getenv('MAPBOX_PUBLIC_TOKEN', '').strip()
            return respond(h, 200, {
                'mapboxToken': public_token if re.fullmatch(r'pk\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', public_token) else None
            })
        if action == 'logout':
            return respond(h, 200, {'ok': True}, cookie=session_cookie(h))
        with connection() as db:
            c=db.cursor(dictionary=True)
            def run(sql,args=()): c.execute(sql,args); return c
            def rows(sql,args=()): return run(sql,args).fetchall()
            if action=='health': result={'ok':True}
            elif action == 'categories': result = rows('SELECT id,nome FROM categorias WHERE ativo=1 ORDER BY nome')
            elif action=='jobs' and method=='GET': result=rows("SELECT v.*,e.nome_fantasia empresa,e.verificacao,a.cidade,a.estado,a.bairro,a.latitude,a.longitude,k.nome categoria,f.data_servico,f.total_horas FROM vagas v JOIN empresas e ON e.id=v.empresa_id LEFT JOIN enderecos a ON a.id=v.endereco_id LEFT JOIN categorias k ON k.id=v.categoria_id LEFT JOIN freelances f ON f.vaga_id=v.id WHERE v.status='ATIVA' ORDER BY v.id DESC LIMIT 300")
            elif action=='register' and method=='POST':
                name = b['nome'].strip()
                email = b['email'].strip().lower()
                p, role = b['senha'], b['tipo']
                phone = re.sub(r'[^0-9]', '', b.get('telefone', ''))
                require(2 <= len(name) <= 150 and len(email) <= 254 and
                        re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email) and
                        8 <= len(p) <= 128 and role in ('CANDIDATO', 'EMPRESA') and
                        b.get('aceite') is True and (not phone or len(phone) in (10, 11, 12, 13)))
                address = None
                if role == 'CANDIDATO':
                    cep = re.sub(r'[^0-9]', '', b.get('cep', ''))
                    city, state = b.get('cidade', '').strip(), b.get('estado', '').strip().upper()
                    require(len(phone) >= 10 and len(cep) == 8 and
                            1 <= len(city) <= 100 and re.fullmatch(r'[A-Z]{2}', state))
                    run('INSERT INTO enderecos(cep,cidade,estado) VALUES(%s,%s,%s)', (cep, city, state))
                    address = c.lastrowid
                salt = secrets.token_hex(16)
                run('INSERT INTO usuarios(nome,email,senha_hash,tipo,telefone,termos_aceitos_em,privacidade_aceita_em) VALUES(%s,%s,%s,%s,%s,NOW(),NOW())',
                    (name,email,salt+':'+password(p,salt),role,phone or None))
                uid = c.lastrowid
                if role == 'EMPRESA':
                    run('INSERT INTO empresas(usuario_id,nome_fantasia) VALUES(%s,%s)', (uid,name))
                else:
                    run('INSERT INTO candidatos(usuario_id,endereco_id) VALUES(%s,%s)', (uid,address))
                result = {'tipo': role, 'nome': name}
                cookie = session_cookie(h, token({'id': uid}), SESSION_AGE)
            elif action == 'login':
                email, p = b['email'].strip().lower(), b['senha']
                require(0 < len(email) <= 254 and 0 < len(p) <= 128)
                u = run('SELECT id,nome,tipo,senha_hash FROM usuarios WHERE email=%s AND ativo=1', (email,)).fetchone()
                encoded = u['senha_hash'] if u else ''
                salt, _, digest = encoded.partition(':')
                if not re.fullmatch(r'[a-fA-F0-9]{32}', salt):
                    salt, digest = '0' * 32, '0' * 64
                matches = hmac.compare_digest(digest, password(p, salt))
                if not u or not matches or u['tipo'] not in ('CANDIDATO', 'EMPRESA'):
                    return respond(h, 401, {'error': 'Credenciais inválidas.'})
                result = {'tipo': u['tipo'], 'nome': u['nome']}
                cookie = session_cookie(h, token(u), SESSION_AGE)
            else:
                current = identity(h, run)
                uid, role = current['id'], current['tipo']
                if action == 'session':
                    result = {'tipo': role, 'nome': current['nome']}
                elif action in ('profile', 'update_profile'):
                    if action == 'update_profile':
                        name = b['nome'].strip()
                        phone = re.sub(r'[^0-9]', '', b.get('telefone', ''))
                        summary = b.get('descricao', '').strip()
                        goal = b.get('objetivo', '').strip()
                        require(2 <= len(name) <= 150 and (not phone or 10 <= len(phone) <= 13) and
                                len(summary) <= 2000 and len(goal) <= 1000)
                        run('UPDATE usuarios SET nome=%s,telefone=%s WHERE id=%s', (name, phone or None, uid))
                        if role == 'CANDIDATO':
                            run('UPDATE candidatos SET biografia=%s,objetivo_profissional=%s WHERE usuario_id=%s',
                                (summary, goal, uid))
                        else:
                            logo = b.get('logo', '').strip()
                            url = urlsplit(logo)
                            require(not logo or (len(logo) <= 500 and url.scheme == 'https' and url.hostname and not url.username))
                            run('UPDATE empresas SET nome_fantasia=%s,descricao=%s,logo_url=%s WHERE usuario_id=%s',
                                (name, summary, logo or None, uid))
                        result = {'nome': name, 'tipo': role}
                    elif role == 'CANDIDATO':
                        result = run('SELECT u.nome,u.telefone,c.biografia descricao,c.objetivo_profissional objetivo,a.cep '
                                     'FROM usuarios u JOIN candidatos c ON c.usuario_id=u.id '
                                     'LEFT JOIN enderecos a ON a.id=c.endereco_id WHERE u.id=%s', (uid,)).fetchone()
                    else:
                        result = run('SELECT u.nome,u.telefone,e.descricao,e.logo_url logo FROM usuarios u '
                                     'JOIN empresas e ON e.usuario_id=u.id WHERE u.id=%s', (uid,)).fetchone()
                elif action=='publish' and role=='EMPRESA' and method=='POST':
                    company = run('SELECT id FROM empresas WHERE usuario_id=%s', (uid,)).fetchone()
                    require(company)
                    job_id = int(b['id']) if b.get('id') else None
                    if job_id is not None:
                        existing = run('SELECT endereco_id FROM vagas WHERE id=%s AND empresa_id=%s FOR UPDATE',
                                       (job_id, company['id'])).fetchone()
                        if existing is None:
                            raise PermissionError('Vaga indispon\u00edvel para edi\u00e7\u00e3o.')
                    else:
                        existing = None
                    if b.get('encerrar') is True:
                        require(job_id is not None)
                        run("UPDATE vagas SET status='ENCERRADA' WHERE id=%s AND empresa_id=%s", (job_id, company['id']))
                        result = {'ok': True, 'id': job_id}
                    else:
                        title, description = b['titulo'].strip(), b['descricao'].strip()
                        city, state = b['cidade'].strip(), b['estado'].strip().upper()
                        district = b.get('bairro', '').strip()
                        kind, mode, unit = b['tipo'], b['modalidade'], b['remuneracao_tipo']
                        quantity = int(b.get('quantidade') or 1)
                        salary = Decimal(str(b['salario'])) if b.get('salario') not in ('', None) else None
                        category = int(b['categoria_id']) if b.get('categoria_id') else None
                        lat, lon = b.get('latitude'), b.get('longitude')
                        lat = None if lat in ('', None) else float(lat)
                        lon = None if lon in ('', None) else float(lon)
                        require(1 <= len(title) <= 150 and 1 <= len(description) <= 12000 and
                                1 <= len(city) <= 100 and len(district) <= 100 and re.fullmatch(r'[A-Z]{2}', state) and
                                1 <= quantity <= 100000 and len(b.get('requisitos', '')) <= 12000 and
                                kind in ('CLT', 'PJ', 'FREELANCE', 'TEMPORARIO', 'ESTAGIO', 'JOVEM_APRENDIZ') and
                                mode in ('PRESENCIAL', 'REMOTO', 'HIBRIDO') and unit in ('MENSAL', 'HORA', 'DIARIA', 'TOTAL') and
                                (salary is None or salary.is_finite() and 0 <= salary <= Decimal('9999999999.99')) and
                                ((lat is None and lon is None) or (lat is not None and lon is not None and -90 <= lat <= 90 and -180 <= lon <= 180)))
                        if category is not None:
                            require(run('SELECT id FROM categorias WHERE id=%s AND ativo=1', (category,)).fetchone())
                        service_date = hours = begins = ends = None
                        if kind == 'FREELANCE':
                            service_date = date.fromisoformat(b['data_servico'])
                            hours = Decimal(str(b['total_horas'])) if b.get('total_horas') else None
                            require(hours is None or hours.is_finite() and 0 < hours <= 9999)
                            begins = clock_time.fromisoformat(b['horario_inicio']) if b.get('horario_inicio') else None
                            ends = clock_time.fromisoformat(b['horario_fim']) if b.get('horario_fim') else None
                        run('INSERT INTO enderecos(cidade,estado,bairro,latitude,longitude) VALUES(%s,%s,%s,%s,%s)',
                            (city,state,district,lat,lon))
                        address = c.lastrowid
                        values = (address, category, title, description, b.get('requisitos'), kind, mode,
                                  salary, unit, quantity, bool(b.get('urgente')), bool(b.get('experiencia')), begins, ends)
                        fields = ('endereco_id','categoria_id','titulo','descricao','requisitos','tipo','modalidade',
                                  'salario_minimo','remuneracao_tipo','quantidade_vagas','urgente','exige_experiencia',
                                  'horario_inicio','horario_fim')
                        assignments = ','.join(field + '=%s' for field in fields)
                        if existing is None:
                            run("INSERT INTO vagas SET " + assignments + ",empresa_id=%s,status='ATIVA',publicado_em=NOW()",
                                (*values, company['id']))
                            job_id = c.lastrowid
                        else:
                            run('UPDATE vagas SET ' + assignments + ' WHERE id=%s AND empresa_id=%s',
                                (*values, job_id, company['id']))
                        if service_date is not None:
                            run('INSERT INTO freelances(vaga_id,data_servico,total_horas) VALUES(%s,%s,%s) '
                                'ON DUPLICATE KEY UPDATE data_servico=%s,total_horas=%s',
                                (job_id, service_date, hours, service_date, hours))
                        result = {'ok': True, 'id': job_id}
                elif action in ('apply','save','report') and role=='CANDIDATO' and method=='POST':
                    cid=run('SELECT id FROM candidatos WHERE usuario_id=%s',(uid,)).fetchone()['id']; vid=int(b['id']); require(run("SELECT id FROM vagas WHERE id=%s AND status='ATIVA' FOR UPDATE",(vid,)).fetchone())
                    if action == 'apply':
                        introduction = b.get('apresentacao', '').strip()
                        resume = b.get('curriculo_url', '').strip()
                        require(len(introduction) <= 3000 and len(resume) <= 500)
                        if resume:
                            parsed = urlsplit(resume)
                            require(parsed.scheme == 'https' and parsed.hostname and not parsed.username)
                            introduction = f'{introduction}\n\nCurr\u00edculo: {resume}'.strip()
                        run('INSERT IGNORE INTO candidaturas(candidato_id,vaga_id,apresentacao) VALUES(%s,%s,%s)',
                            (cid, vid, introduction))
                    elif action=='save': run('INSERT IGNORE INTO vagas_salvas(candidato_id,vaga_id) VALUES(%s,%s)',(cid,vid))
                    else: run('INSERT INTO denuncias(usuario_id,vaga_id,motivo) VALUES(%s,%s,%s)',(uid,vid,b['motivo']))
                    result={'ok':True}
                elif action=='panel':
                    if role=='CANDIDATO': result={'applications':rows('SELECT v.titulo,a.status,a.criado_em FROM candidaturas a JOIN candidatos c ON c.id=a.candidato_id JOIN vagas v ON v.id=a.vaga_id WHERE c.usuario_id=%s',(uid,)), 'saved':rows('SELECT v.titulo FROM vagas_salvas s JOIN candidatos c ON c.id=s.candidato_id JOIN vagas v ON v.id=s.vaga_id WHERE c.usuario_id=%s',(uid,))}
                    else: result={'jobs':rows('SELECT v.*,a.cidade,a.estado,a.bairro,a.latitude,a.longitude,f.data_servico,f.total_horas FROM vagas v JOIN empresas e ON e.id=v.empresa_id LEFT JOIN enderecos a ON a.id=v.endereco_id LEFT JOIN freelances f ON f.vaga_id=v.id WHERE e.usuario_id=%s',(uid,)), 'applications':rows('SELECT a.id,v.titulo,u.nome,a.status,a.apresentacao FROM candidaturas a JOIN vagas v ON v.id=a.vaga_id JOIN empresas e ON e.id=v.empresa_id JOIN candidatos c ON c.id=a.candidato_id JOIN usuarios u ON u.id=c.usuario_id WHERE e.usuario_id=%s',(uid,))}
                elif action=='status' and role=='EMPRESA' and method=='POST':
                    require(b['status'] in ('EM_ANALISE','ENTREVISTA','APROVADA','NAO_SELECIONADA')); run('UPDATE candidaturas a JOIN vagas v ON v.id=a.vaga_id JOIN empresas e ON e.id=v.empresa_id SET a.status=%s WHERE a.id=%s AND e.usuario_id=%s',(b['status'],b['id'],uid)); result={'ok':True}
                else: raise PermissionError('Ação não autorizada.')
            db.commit()
        code=200
    except PermissionError as exc:
        code, result = 403, {'error': str(exc)}
    except (AttributeError, KeyError, TypeError, ValueError, InvalidOperation):
        code, result = 400, {'error': 'Confira os campos obrigatórios e os valores informados.'}
    except DatabaseError as exc:
        if exc.errno == 1062 and action == 'register':
            code, result = 409, {'error': 'Já existe uma conta com esse e-mail.'}
        else:
            LOGGER.error('Falha MySQL em %s (errno=%s, sqlstate=%s)', action, exc.errno, exc.sqlstate)
            code, result = 503, {'error': 'Banco indisponível ou falha ao gravar. Tente novamente.'}
    except Exception as exc:
        LOGGER.error('Falha em %s (%s)', action, type(exc).__name__)
        code, result = 500, {'error': 'Não foi possível concluir a operação.'}
    respond(h, code, result, cookie=cookie if code == 200 else None)


def respond(handler, code, result, cookie=None, allow=None):
    data = json.dumps(result, default=str, ensure_ascii=False).encode()
    handler.send_response(code)
    handler.send_header('Content-Type', 'application/json; charset=utf-8')
    handler.send_header('Content-Length', str(len(data)))
    handler.send_header('Cache-Control', 'no-store')
    handler.send_header('X-Content-Type-Options', 'nosniff')
    if cookie:
        handler.send_header('Set-Cookie', cookie)
    if allow:
        handler.send_header('Allow', allow)
    handler.end_headers()
    handler.wfile.write(data)
