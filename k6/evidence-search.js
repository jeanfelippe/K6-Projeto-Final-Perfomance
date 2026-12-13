import http from 'k6/http';
import { check } from 'k6';

const BASE = __ENV.BASE_URL || 'http://127.0.0.1:3000';

export const options = {
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  summaryTimeUnit: 'ms',
  scenarios: {
    search_load: {
      executor: 'ramping-arrival-rate',
      startRate: 5,
      timeUnit: '1s',
      preAllocatedVUs: 220,
      maxVUs: 450,
      gracefulStop: '15s',
      stages: [
        { duration: '10s', target: 30 },
        { duration: '20s', target: 90 },
        { duration: '10s', target: 15 },
      ],
    },
  },
  thresholds: {
    'http_req_duration{name:GET /search/products}': ['p(95)<500'],
  },
};

export default function () {
  const res = http.get(`${BASE}/search/products?q=Notebook&category=Electronics&limit=5`, {
    tags: { name: 'GET /search/products' },
  });
  check(res, { 'busca responde 200': (r) => r.status === 200 });
}
