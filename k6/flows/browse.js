import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, OPEN_THINK_TIME } from '../lib/config.js';
import { catalog } from '../lib/catalog.js';
import { authHeaders } from '../lib/auth.js';

export function openTraffic(data) {
  const sample = catalog[(__VU + __ITER) % catalog.length];
  const products = http.get(
    `${BASE_URL}/products?category=${encodeURIComponent(sample.category)}&search=${encodeURIComponent(sample.q)}&limit=10`,
    { tags: { name: 'GET /products' } },
  );
  check(products, { 'listagem de produtos retorna 200': (r) => r.status === 200 });

  sleep(OPEN_THINK_TIME);

  const search = http.get(
    `${BASE_URL}/search/products?q=${encodeURIComponent(sample.q)}&category=${encodeURIComponent(sample.category)}&limit=5`,
    { tags: { name: 'GET /search/products' } },
  );
  check(search, { 'busca aberta retorna 200': (r) => r.status === 200 });

  sleep(OPEN_THINK_TIME);

  const orders = http.get(`${BASE_URL}/orders`, {
    ...authHeaders(data.adminToken),
    tags: { name: 'GET /orders' },
  });
  check(orders, {
    'pedidos usam o token gerado no setup': (r) => r.status === 200 || r.status === 503,
  });
}
