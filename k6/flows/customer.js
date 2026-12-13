import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, THINK_TIME } from '../lib/config.js';
import { catalog } from '../lib/catalog.js';
import { authHeaders } from '../lib/auth.js';
import { uniqueUser } from '../lib/users.js';
import { checkoutDuration, loginDuration, ordersCreated, registerDuration, registerSuccess } from '../lib/metrics.js';

export function customerJourney() {
  const profile = uniqueUser();
  const created = http.post(`${BASE_URL}/auth/register`, JSON.stringify(profile), {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'POST /auth/register' },
  });
  registerDuration.add(created.timings.duration);
  registerSuccess.add(created.status === 201);
  check(created, { 'cadastro retorna 201': (r) => r.status === 201 });

  sleep(THINK_TIME);

  const login = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: profile.email, password: profile.password }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'POST /auth/login' } },
  );
  loginDuration.add(login.timings.duration);
  const token = login.status === 200 ? login.json('token') : '';
  check(login, {
    'login retorna 200': (r) => r.status === 200,
    'login devolve token': () => token.length > 0,
  });

  const me = http.get(`${BASE_URL}/auth/me`, { ...authHeaders(token), tags: { name: 'GET /auth/me' } });
  check(me, {
    'perfil reutiliza o token do login': (r) => r.status === 200 && r.json('user.email') === profile.email,
  });

  sleep(THINK_TIME);

  const sample = catalog[(__VU + __ITER) % catalog.length];
  const search = http.get(
    `${BASE_URL}/search/products?q=${encodeURIComponent(sample.q)}&category=${encodeURIComponent(sample.category)}&limit=5`,
    { tags: { name: 'GET /search/products' } },
  );
  const items = search.status === 200 ? search.json('items') : [];
  check(search, {
    'busca retorna 200': (r) => r.status === 200,
    'busca devolve itens da massa': () => items.length > 0,
  });

  if (!items.length || !token) return;

  const productId = items[0].id;
  sleep(THINK_TIME);

  const cart = http.post(`${BASE_URL}/cart/items`, JSON.stringify({ productId, quantity: 1 }), {
    ...authHeaders(token),
    tags: { name: 'POST /cart/items' },
  });
  check(cart, { 'carrinho reutiliza o id do produto buscado': (r) => r.status === 201 });

  const order = http.post(`${BASE_URL}/orders`, null, { ...authHeaders(token), tags: { name: 'POST /orders' } });
  checkoutDuration.add(order.timings.duration);
  check(order, {
    'pedido criado ou degradado pela carga': (r) => r.status === 201 || r.status === 503,
  });
  if (order.status !== 201) return;

  ordersCreated.add(1);
  const orderId = order.json('id');
  const lookup = http.get(`${BASE_URL}/orders/${orderId}`, {
    ...authHeaders(token),
    tags: { name: 'GET /orders/:id' },
  });
  check(lookup, {
    'consulta reutiliza o id do pedido': (r) => r.status === 200 && r.json('id') === orderId,
  });
}
