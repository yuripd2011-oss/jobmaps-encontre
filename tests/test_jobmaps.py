"""HTTP integration against the configured MySQL, with transactional fixtures."""
import json
import secrets
import threading
import unittest
from contextlib import contextmanager
from http.cookiejar import CookieJar
from http.server import HTTPServer
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, build_opener, HTTPCookieProcessor

from lib import app
from lib.db import connection
from run_local import Local


class TransactionView:
    def __init__(self, database):
        self.database = database

    def cursor(self, **options):
        return self.database.cursor(**options)

    def commit(self):
        pass


class JobMapsFlow(unittest.TestCase):
    def test_candidate_and_company(self):
        with connection() as database:
            database.start_transaction()

            @contextmanager
            def isolated_request():
                with database.cursor() as cursor:
                    cursor.execute('SAVEPOINT jobmaps_test_request')
                try:
                    yield TransactionView(database)
                except Exception:
                    with database.cursor() as cursor:
                        cursor.execute('ROLLBACK TO SAVEPOINT jobmaps_test_request')
                    raise
                finally:
                    with database.cursor() as cursor:
                        cursor.execute('RELEASE SAVEPOINT jobmaps_test_request')

            try:
                with patch.object(app, 'connection', isolated_request), HTTPServer(('127.0.0.1', 0), Local) as server:
                    worker = threading.Thread(target=server.serve_forever, daemon=True)
                    worker.start()
                    try:
                        self.flow('http://127.0.0.1:' + str(server.server_port))
                    finally:
                        server.shutdown()
                        worker.join()
            finally:
                database.rollback()

    def flow(self, url):
        company = build_opener(HTTPCookieProcessor(CookieJar()))
        candidate = build_opener(HTTPCookieProcessor(CookieJar()))
        def request(client, path, body=None, status=200):
            payload = json.dumps(body).encode() if body is not None else None
            req = Request(url + path, data=payload, headers={'Content-Type': 'application/json'})
            try:
                response = client.open(req, timeout=20)
            except HTTPError as error:
                response = error
            with response:
                self.assertEqual(response.status, status, path)
                if response.headers.get_content_type() == 'application/json':
                    return json.load(response)
                return response.read()

        suffix = secrets.token_hex(6)
        credentials = {'email': f'jobmaps-empresa-{suffix}@example.invalid', 'senha': secrets.token_hex(16)}
        self.assertIn(b'JobMaps', request(company, '/'))
        request(company, '/api/health')
        request(company, '/api/panel', status=403)
        categories = request(company, '/api/categories')
        registration = dict(credentials, tipo='EMPRESA', nome='Empresa ficticia - teste', aceite=True)
        request(company, '/api/register', registration)
        request(company, '/api/register', registration, 409)
        self.assertEqual(request(company, '/api/session')['tipo'], 'EMPRESA')
        request(company, '/api/logout', {})
        request(company, '/api/session', status=403)
        request(company, '/api/login', dict(credentials, senha='senha-incorreta'), 401)
        request(company, '/api/login', credentials)
        request(company, '/api/update_profile', {'nome': 'Empresa ficticia atualizada', 'descricao': 'Perfil de teste'})
        self.assertEqual(request(company, '/api/profile')['descricao'], 'Perfil de teste')
        opportunity = dict(titulo='Vaga ficticia ' + suffix, descricao='Teste automatizado', cidade='Brasilia',
                           estado='DF', latitude=-15.79, longitude=-47.88, modalidade='PRESENCIAL',
                           tipo='FREELANCE', remuneracao_tipo='HORA', salario='100.00',
                           data_servico='2030-04-01', horario_inicio='09:00', horario_fim='13:00',
                           total_horas='4', categoria_id=categories[0]['id'])
        job_id = request(company, '/api/publish', opportunity)['id']
        previous = next(job for job in request(company, '/api/jobs') if job['id'] == job_id)
        self.assertEqual(previous['tipo'], 'FREELANCE')
        self.assertEqual(previous['data_servico'], '2030-04-01')
        opportunity['titulo'] += ' atualizado'
        other = build_opener(HTTPCookieProcessor(CookieJar()))
        request(other, '/api/register', dict(registration, email=f'jobmaps-outra-{suffix}@example.invalid'))
        request(other, '/api/publish', dict(opportunity, id=job_id), 403)
        request(company, '/api/publish', dict(opportunity, id=job_id))
        updated = next(job for job in request(company, '/api/jobs') if job['id'] == job_id)
        self.assertEqual(updated['titulo'], opportunity['titulo'])
        request(candidate, '/api/register', dict(nome='Candidato ficticio - teste', tipo='CANDIDATO',
                email=f'jobmaps-candidato-{suffix}@example.invalid', senha=secrets.token_hex(16),
                aceite=True, cep='70040900', cidade='Brasilia', estado='DF', telefone='61999000100'))
        self.assertEqual(request(candidate, '/api/session')['tipo'], 'CANDIDATO')
        self.assertEqual(request(candidate, '/api/profile')['cep'], '70040900')
        request(candidate, '/api/update_profile', {'nome': 'Candidato ficticio', 'objetivo': 'Atendimento'})
        self.assertEqual(request(candidate, '/api/profile')['objetivo'], 'Atendimento')
        request(candidate, '/api/publish', {'id': job_id, 'encerrar': True}, 403)
        request(candidate, '/api/apply', {'id': job_id, 'curriculo_url': 'http://example.invalid/cv'}, 400)
        resume = 'https://example.invalid/curriculo'
        request(candidate, '/api/apply', {'id': job_id, 'apresentacao': 'Teste automatizado', 'curriculo_url': resume})
        request(candidate, '/api/save', {'id': job_id})
        panel = request(candidate, '/api/panel')
        self.assertEqual(panel['saved'][0]['titulo'], opportunity['titulo'])
        self.assertEqual(panel['applications'][0]['status'], 'ENVIADA')
        application = request(company, '/api/panel')['applications'][0]
        self.assertIn(resume, application['apresentacao'])
        request(company, '/api/status', {'id': application['id'], 'status': 'ENTREVISTA'})
        self.assertEqual(request(candidate, '/api/panel')['applications'][0]['status'], 'ENTREVISTA')
        request(company, '/api/publish', {'id': job_id, 'encerrar': True})
        self.assertFalse(any(job['id'] == job_id for job in request(company, '/api/jobs')))
        request(candidate, '/api/logout', {})
        request(candidate, '/api/panel', status=403)
