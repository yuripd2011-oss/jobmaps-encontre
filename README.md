# JobMaps Encontre

Plataforma acadêmica de vagas e trabalhos freelance com mapa, frontend em HTML/CSS/JavaScript, API Python e MySQL no Aiven.

## Executar no VS Code

Abra a pasta que contém Jobmaps Encontre e use **Terminal > Executar Tarefa**. As tarefas JobMaps instalam dependências, executam o servidor e rodam os testes. Os comandos abaixo devem ser executados dentro de Jobmaps Encontre.

```powershell
python -m pip install -r requirements.txt
python -B run_local.py
python -B -m unittest discover -s tests
```

Abra http://127.0.0.1:8000. Para configurar outra máquina, copie .env.example para .env e preencha os dados do Aiven. Configure o certificado CA por arquivo local ou pela variável DB_SSL_CA. Gere um segredo de sessão com o comando abaixo e guarde o resultado somente no .env.

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Para um banco novo chamado jobmaps, execute python scripts/setup_db.py. O esquema usa criação condicional de tabelas. O teste de integração usa contas e vaga fictícias em uma transação revertida ao final. Ele pode consumir IDs de auto incremento.

## Uso

Entre como empresa para publicar, editar e encerrar vagas e gerenciar candidaturas. Entre como candidato para se candidatar, salvar vagas e acompanhar o status. O mapa exibe vagas que têm latitude e longitude. O CEP filtra as vagas pelo município retornado pelo ViaCEP. O filtro em quilômetros usa a geolocalização autorizada pelo navegador e calcula a distância em linha reta.

## Vercel

Importe o repositório privado, selecione a equipe Nexasoft e configure as variáveis DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL_CA e APP_SECRET em Preview e Production. Use o conteúdo do certificado em DB_SSL_CA. O vercel.json aponta para public e empacota lib junto às funções Python em api. Valide /api/health e o fluxo de login em Preview antes de promover.
