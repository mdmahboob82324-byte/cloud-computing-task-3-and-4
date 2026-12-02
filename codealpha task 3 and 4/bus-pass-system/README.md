# Cloud-Based Bus Pass System (CodeAlpha Task 3)

Online bus pass booking API designed for cloud hosting, with protection against ticket loss,
theft and wrong pricing, and horizontal auto-scaling for high traffic.

## How each requirement is met

| Requirement | Solution |
|---|---|
| Prevent ticket **loss** | Passes stored in PostgreSQL (Multi-AZ on cloud); user can re-open them on any device. Transactions + `Idempotency-Key` stop lost/duplicate bookings on retries. Audit log for every change. |
| Prevent ticket **theft** | JWT login; QR is HMAC-signed, expires in 60s, and each QR nonce works only once (replay blocked by UNIQUE constraint). Only conductors can validate. |
| Prevent **incorrect pricing** | Price read from `pass_prices` table on the server, client cannot send a price. Paid price stored on the pass and protected by a DB trigger (immutable). |
| **High traffic** | Stateless API in Docker, run on ECS Fargate behind a Load Balancer with auto-scaling on CPU. Graceful shutdown, health checks, rate limiting, DB connection pool. |
| **Reliability** | Multi-AZ database, health-check based replacement of bad servers, CloudWatch logs/alarms, CI tests. |

## Run locally (Docker)

```bash
docker compose up --build
curl http://localhost:3000/health
```

## Run locally (without Docker)

```bash
npm install
cp .env.example .env          # then edit secrets
psql "$DATABASE_URL" -f db/schema.sql
npm run dev
npm test
```

## Try the API

```bash
# 1. Register (copy the token from the response)
curl -X POST localhost:3000/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

export TOKEN=PASTE_TOKEN_HERE

# 2. See routes and official prices
curl localhost:3000/api/routes

# 3. Create a pass (price comes from the server)
curl -X POST localhost:3000/api/passes -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: order-0001-abc" -H "Content-Type: application/json" \
  -d '{"routeId":1,"passType":"MONTHLY"}'

# 4. Pay and activate (use the pass id from step 3)
curl -X POST localhost:3000/api/passes/PASS_ID/pay -H "Authorization: Bearer $TOKEN"

# 5. Get a 60-second QR token
curl localhost:3000/api/passes/PASS_ID/qr -H "Authorization: Bearer $TOKEN"
```

### Conductor validation

```bash
# make a user a conductor (then log in again to get a new token)
docker compose exec db psql -U buspass -c "UPDATE users SET role='conductor' WHERE email='conductor@example.com';"

curl -X POST localhost:3000/api/validate -H "Authorization: Bearer $CONDUCTOR_TOKEN" \
  -H "Content-Type: application/json" -d '{"token":"QR_TOKEN_HERE"}'
# second scan of the same token -> 409 QR_ALREADY_USED
```

## Load test

```bash
k6 run load/booking.js
```

## Deploy to AWS (ECS Fargate + RDS)

1. **Database**: RDS PostgreSQL, enable **Multi-AZ**, then run `db/schema.sql` against it. Set `DB_SSL=true`.
2. **Secrets**: store `DATABASE_URL`, `JWT_SECRET`, `QR_SECRET` in AWS Secrets Manager.
3. **Image**:
   ```bash
   aws ecr create-repository --repository-name bus-pass-api
   aws ecr get-login-password | docker login --username AWS --password-stdin ACCOUNT.dkr.ecr.REGION.amazonaws.com
   docker build -t bus-pass-api .
   docker tag bus-pass-api:latest ACCOUNT.dkr.ecr.REGION.amazonaws.com/bus-pass-api:latest
   docker push ACCOUNT.dkr.ecr.REGION.amazonaws.com/bus-pass-api:latest
   ```
4. **Service**: create an ECS Fargate service (min 2 tasks, 2 AZs) behind an Application Load Balancer, health check path `/health`.
5. **Auto-scaling** (dynamic servers):
   ```bash
   aws application-autoscaling register-scalable-target --service-namespace ecs \
     --resource-id service/CLUSTER/SERVICE --scalable-dimension ecs:service:DesiredCount \
     --min-capacity 2 --max-capacity 20

   aws application-autoscaling put-scaling-policy --service-namespace ecs \
     --resource-id service/CLUSTER/SERVICE --scalable-dimension ecs:service:DesiredCount \
     --policy-name cpu60 --policy-type TargetTrackingScaling \
     --target-tracking-scaling-policy-configuration '{"TargetValue":60.0,"PredefinedMetricSpecification":{"PredefinedMetricType":"ECSServiceAverageCPUUtilization"},"ScaleOutCooldown":60,"ScaleInCooldown":120}'
   ```
6. **HTTPS**: add an ACM certificate to the ALB listener (443).
7. **Monitoring**: CloudWatch alarms on 5xx count, CPU, and RDS connections.

Any cloud works the same way (Azure Container Apps, Google Cloud Run + Cloud SQL, Render, Railway).

## Production notes

- Replace the mock payment in `src/routes/passes.js` with Razorpay/Stripe and confirm via webhook.
- Add a React frontend that calls these endpoints and renders the QR token with a QR library.
