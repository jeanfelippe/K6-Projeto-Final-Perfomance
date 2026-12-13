import http from 'k6/http';
import { customerJourney } from './flows/customer.js';
import { openTraffic } from './flows/browse.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, BASE_URL, CLOSED_VUS, OPEN_PEAK_RATE, STAGE_RAMP, STAGE_RAMP_DOWN, STAGE_STEADY } from './lib/config.js';

export const options = {
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  summaryTimeUnit: 'ms',
  scenarios: {
    closed_model: {
      executor: 'ramping-vus',
      exec: 'closedScenario',
      startVUs: 0,
      gracefulRampDown: '10s',
      stages: [
        { duration: STAGE_RAMP, target: CLOSED_VUS },
        { duration: STAGE_STEADY, target: CLOSED_VUS },
        { duration: STAGE_RAMP_DOWN, target: 0 },
      ],
    },
    open_model: {
      executor: 'ramping-arrival-rate',
      exec: 'openScenario',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 30,
      maxVUs: 80,
      stages: [
        { duration: STAGE_RAMP, target: OPEN_PEAK_RATE },
        { duration: STAGE_STEADY, target: OPEN_PEAK_RATE },
        { duration: STAGE_RAMP_DOWN, target: 1 },
      ],
    },
  },
  thresholds: {
    checks: ['rate>0.90'],
    http_req_failed: ['rate<0.40'],
    register_success: ['rate>0.95'],
    login_duration: ['p(95)<5000'],
    'http_req_duration{name:GET /products}': ['p(95)<6000'],
    'http_req_duration{name:GET /search/products}': ['p(95)<6000'],
    'http_req_failed{name:POST /auth/register}': ['rate<0.05'],
    'http_req_failed{name:POST /auth/login}': ['rate<0.05'],
  },
};

export function setup() {
  const health = http.get(`${BASE_URL}/status`);
  if (health.status !== 200) {
    throw new Error(`API indisponível em ${BASE_URL} (status ${health.status})`);
  }

  const login = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (login.status !== 200 || !login.json('token')) {
    throw new Error(`login de ${ADMIN_EMAIL} falhou com status ${login.status}`);
  }
  return { adminToken: login.json('token') };
}

export function closedScenario() {
  customerJourney();
}

export function openScenario(data) {
  openTraffic(data);
}
