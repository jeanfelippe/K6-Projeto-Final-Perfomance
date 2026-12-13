# E-commerce Performance Lab API

API REST local para aulas de testes de performance com k6 e JMeter. A aplicação usa Node.js, Express e armazenamento exclusivamente em memória; não depende de banco de dados nem de serviços externos. Os dados iniciais são criados novamente a cada inicialização.

## Requisitos e instalação

- Node.js 18 ou superior e npm.

Na pasta do projeto:


npm install
npm start


O serviço inicia em `http://localhost:3000`. Para desenvolvimento com reinício automático: `npm run dev`.

## Usuário 

Credenciais: admin@ecommerce.local / 123456


curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"email":"admin@ecommerce.local","password":"123456"}'


A resposta inclui token e usuario. 


## Swagger / OpenAPI

Abra [http://localhost:3000/api-docs](http://localhost:3000/api-docs). A especificação JSON fica em `/api-docs/openapi.json`


## Teste de performance com k6

É preciso ter o [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) instalado e a API no ar (`npm start`). Na pasta do projeto:


npm run perf


O comando executa `k6/performance.js` e, ao final, grava o dashboard em `reports/test-dashboard.html`. O resumo numérico fica em `reports/k6-summary.json`.

Variáveis de ambiente opcionais, lidas em `k6/lib/config.js`:


BASE_URL=http://127.0.0.1:3000
ADMIN_EMAIL=admin@ecommerce.local
ADMIN_PASSWORD=123456
CLOSED_VUS=10
OPEN_PEAK_RATE=15
THINK_TIME=1
OPEN_THINK_TIME=0.3
STAGE_RAMP=20s
STAGE_STEADY=30s
STAGE_RAMP_DOWN=15s



### Onde cada conceito foi aplicado

**Ramp-up e ramp-down (stages).** Os dois cenários em `k6/performance.js` usam `stages`. Em `closed_model`(Modelo fechado) = modelo fechado, os VUs sobem de 0 até `CLOSED_VUS`=variavel com quantidade de carga, permanecem em `STAGE_STEADY`=tempo pre definido de espera e descem até 0. Em `open_model`(Modelo aberto), a taxa sobe de 1 iteração/s até `OPEN_PEAK_RATE`=15s, permanece e desce de volta a 1. As durações vêm de `STAGE_RAMP`(subida), `STAGE_STEADY` e `STAGE_RAMP_DOWN`(descida).

**Think time.** Entre cadastro, login, busca e checkout, `customerJourney()` em `k6/flows/customer.js` chama `sleep(THINK_TIME)`. No fluxo aberto, `openTraffic()` em `k6/flows/browse.js` chama `sleep(OPEN_THINK_TIME)` entre a listagem, a busca e a consulta de pedidos.

**Checks.** Cada resposta relevante passa por `check()`. Exemplos: cadastro 201 e login com token em `k6/flows/customer.js`; listagem 200 e pedidos 200 ou 503 em `k6/flows/browse.js`. O threshold `checks: ['rate>0.90']` em `k6/performance.js` exige que pelo menos 90% desses checks passem.

**Thresholds.** O objeto `thresholds` em `k6/performance.js` limita falha HTTP geral, duração p95 de `GET /products` e `GET /search/products`, falha de cadastro e login, a métrica customizada `register_success` e `login_duration`.

**Geração dinâmica de dados únicos.** `uniqueUser()` em `k6/lib/users.js` monta nome, e-mail e senha com `__VU`, `__ITER` e `Date.now()`. `customerJourney()` envia esse payload em `POST /auth/register`, então cada iteração cadastra um usuário novo.

**Reaproveitamento de dados de outra request.** No fluxo fechado, o token devolvido por `POST /auth/login` autentica `GET /auth/me`, o carrinho e o pedido; o `id` do primeiro item da busca vai para `POST /cart/items`; o `id` do pedido vai para `GET /orders/:id`. No fluxo aberto, `setup()` faz o login do admin e `openTraffic(data)` envia `data.adminToken` em `GET /orders`.

**Variáveis de ambiente.** `k6/lib/config.js` lê `__ENV.BASE_URL`, credenciais do admin, quantidade de VUs, taxa de pico, think time e duração dos estágios. Os cenários e os fluxos importam esses valores em vez de fixá-los no meio do teste.

**Shared Array (massa externa).** `k6/data/catalog.json` traz termos e categorias de busca. `k6/lib/catalog.js` carrega o arquivo com `open()` e `new SharedArray(...)`. Os dois fluxos escolhem uma linha com `catalog[(__VU + __ITER) % catalog.length]`, compartilhada entre os VUs sem reler o arquivo a cada iteração.

**Função `setup`.** `setup()` em `k6/performance.js` chama `GET /status` e, se a API estiver no ar, `POST /auth/login` com o admin. O token retornado entra no cenário aberto. Se o status ou o login falham, o teste é interrompido antes da carga.

**Métricas customizadas.** `k6/lib/metrics.js` define as trends `register_duration`, `login_duration` e `checkout_duration`, a rate `register_success` e o counter `orders_created`. `customerJourney()` registra a duração e o sucesso do cadastro, a duração do login e do checkout, e incrementa o counter só quando `POST /orders` responde 201. `register_success` e `login_duration` também entram nos thresholds.

**Modelo fechado (VUs).** O cenário `closed_model`(modelo fechado) usa o executor `ramping-vus`. A carga é a quantidade de usuários virtuais, cada um repetindo `closedScenario()` → `customerJourney()` enquanto o estágio mantém os VUs ativos.

**Modelo aberto (throughput).** O cenário `open_model` usa o executor `ramping-arrival-rate`. A carga é a taxa de iterações por segundo (`timeUnit: '1s'`), executando `openScenario()` → `openTraffic()`.

**Modularização.** `k6/performance.js` só declara opções, thresholds, `setup` e os dois executores. A configuração fica em `k6/lib/config.js`, as métricas em `k6/lib/metrics.js`, a massa em `k6/lib/catalog.js`, o usuário único em `k6/lib/users.js`, o header autenticado em `k6/lib/auth.js`, a jornada do VU em `k6/flows/customer.js` e o tráfego por taxa em `k6/flows/browse.js`.
