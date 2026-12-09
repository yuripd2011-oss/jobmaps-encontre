# Verificação do JobMaps Encontre

## Integração local com o Aiven

O comando python -B -m unittest discover -s tests completou em 34,838 segundos. O teste executou cadastro de empresa e candidato, rejeição de e-mail duplicado, login, restauração de sessão via cookie, logout e bloqueio de rota privada. Validou confirmação de dados no MySQL dentro da transação de teste, incluindo perfis, cadastro e edição de freelance, proibição de edição por outra empresa, candidatura, favoritos, atualização de status e encerramento de vaga. A transação foi revertida. O teste não verifica gravação permanente após commit.

## Chrome

A página abriu em 390 por 844 pixels sem rolagem horizontal. Foram exercitados os formulários, resposta 401 para senha inválida, alteração do filtro de modalidade, carregamento do Leaflet e consulta ao ViaCEP. O teste não simulou consentimento de geolocalização nem percorreu todo o fluxo autenticado pelo navegador.

## Hospedagem

O primeiro build atingiu o limite de 12 funções do plano Hobby. A API foi consolidada em uma função Python. Com as variáveis configuradas, staging respondeu HTTP 200 na rota de saúde e na listagem de vagas.

Em produção, a página inicial, a saúde da API e a listagem de vagas responderam HTTP 200 sem autenticação da Vercel. A rota de saúde confirmou a conexão com o Aiven. O painel retornou HTTP 403 para uma requisição anônima. A página pública está em [jobmaps-encontre.vercel.app](https://jobmaps-encontre.vercel.app/).

## Resumo para a apresentação

O JobMaps combina mapa e listagem filtrável. A empresa publica vagas, inclusive freelance, e acompanha candidaturas da sua organização. O candidato salva vagas, se candidata e acompanha o status. O MySQL armazena os registros, e a API Python valida as permissões. A consulta por CEP seleciona o município. A estimativa em quilômetros usa geolocalização autorizada e distância em linha reta.
