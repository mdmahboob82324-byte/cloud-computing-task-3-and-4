// k6 load test:  k6 run load/booking.js   (set BASE_URL if not local)
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 200 },   // traffic spike
    { duration: '30s', target: 0 },
  ],
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<500'] },
};

export default function () {
  const res = http.get(`${BASE}/api/routes`);
  check(res, { 'routes 200': (r) => r.status === 200 });
  sleep(1);
}
