# Deployment Guide

This project is split into:
- `packages/client` — React/Vite frontend
- `packages/server` — Express API + worker pipeline

Production uses:
- Docker images for API and worker
- Redis for queues, cache, and refresh-token/session tracking
- MongoDB for persistent data
- S3/CloudFront for frontend hosting
- nginx as the reverse proxy for API + SSE traffic

## 1) Required environment variables

Create a production `.env` file for the server and workers.

### Core
- `NODE_ENV=production`
- `MONGODB_URI=<mongo connection string>`
- `REDIS_URL=redis://<host>:6379`
- `AWS_REGION=<region>`
- `AWS_S3_BUCKET=<bucket>`
- `BEDROCK_MODEL_ID=<bedrock model id>`
- `OBSCURA_SERVER_IP=<playwright proxy host>`
- `OBSCURA_X_API_KEY=<playwright proxy key>`
- `ALLOWED_ORIGINS=https://your-frontend-domain.com`

### Auth / security
- `JWT_SECRET=<strong random secret>`
- `JWT_REFRESH_SECRET=<strong random secret>`
- `JWT_ACCESS_EXPIRES_IN=15m`
- `JWT_REFRESH_EXPIRES_IN=30d`
- `ADMIN_API_KEY=<optional admin header secret>`
- `MAX_UPLOAD_BYTES=2097152`

### Optional AWS credentials
Use IAM roles when possible. If you need static credentials locally:
- `AWS_ACCESS_KEY_ID=<key>`
- `AWS_SECRET_ACCESS_KEY=<secret>`

## 2) Build the images

From the repo root:

```bash
docker build -f infra/docker/api.Dockerfile -t cybrba-api:latest .
docker build -f infra/docker/worker.Dockerfile -t cybrba-worker:latest .
```

If you are using ECR:

```bash
aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <account>.dkr.ecr.<region>.amazonaws.com
docker tag cybrba-api:latest <account>.dkr.ecr.<region>.amazonaws.com/cybrba-api:latest
docker tag cybrba-worker:latest <account>.dkr.ecr.<region>.amazonaws.com/cybrba-worker:latest
docker push <account>.dkr.ecr.<region>.amazonaws.com/cybrba-api:latest
docker push <account>.dkr.ecr.<region>.amazonaws.com/cybrba-worker:latest
```

## 3) Provision AWS resources

Recommended baseline:
- **MongoDB**: MongoDB Atlas cluster
- **Redis**: ElastiCache Redis
- **Frontend**: S3 bucket + CloudFront distribution
- **Backend**: ECS/Fargate or EC2 with Docker Compose
- **DNS / TLS**: Route53 + ACM

### Network checklist
- Put API and worker in private subnets if using ECS
- Allow outbound access to MongoDB, Redis, Bedrock, S3, and the Obscura proxy
- Expose only nginx/ALB on `80/443`
- Keep Redis private; do not expose it publicly

## 4) Deploy backend with Docker Compose

The repo includes `docker-compose.prod.yml` for a full local/staging topology.

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

This starts:
- `redis`
- `api`
- `worker`
- `nginx`

### Notes
- The API serves only the backend in production (`SERVE_CLIENT_DIST=false`)
- nginx should terminate public traffic and forward `/api` to the API container
- SSE needs buffering disabled; this is already configured in `infra/nginx/nginx.conf`

## 5) Frontend deployment

Build the client:

```bash
npm run build -w packages/client
```

Upload `packages/client/dist` to S3, then put CloudFront in front of the bucket.

Recommended CloudFront settings:
- Cache static assets aggressively
- Forward the origin only for HTML
- Enable HTTPS with ACM

## 6) GitHub Actions / CI-CD

Use the workflows in `.github/workflows` to:
- build and push API/worker images
- deploy backend services
- build and upload frontend assets
- invalidate CloudFront after frontend deploy

Required GitHub secrets usually include:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `ECR_REGISTRY`
- `SSH_KEY` / `SSH_HOST` if deploying to EC2 over SSH
- any app-specific secret values mirrored from `.env`

## 7) Smoke test after deploy

After deployment, verify:

```bash
curl https://your-domain.com/healthz
curl https://your-domain.com/readyz
```

Then test the full flow:
1. Register or log in
2. Confirm the refresh cookie is set
3. Run an analysis
4. Watch SSE updates stream in the browser
5. Confirm the worker stores the result in MongoDB

## 8) Refresh-token auth flow

Auth now uses:
- short-lived access token in local storage
- long-lived refresh token in an HTTP-only cookie
- Redis-backed session rotation for refresh tokens
- Redis-backed blacklist for access-token logout

Important production behavior:
- `login`, `register`, and `set-password` issue both tokens
- `refresh` rotates the refresh token and returns a new access token
- `logout` revokes both the refresh session and access token

## 9) Quick local startup

If Redis is not already running locally:

```bash
docker run -d --name cy_redis -p 6379:6379 redis:7-alpine
```

Then run the app:

```bash
npm run dev -w packages/server
npm run dev:worker -w packages/server
npm run dev -w packages/client
```

## 10) Operational checklist

Before going live:
- Verify MongoDB backups are enabled
- Verify Redis persistence / backups are enabled
- Verify S3 bucket policy and CloudFront access
- Verify ACM certificate is issued
- Verify Route53 records point to the correct origin
- Verify worker and API logs are visible in CloudWatch or your logging tool
- Verify `JWT_SECRET` and `JWT_REFRESH_SECRET` are strong and unique
- Verify `ALLOWED_ORIGINS` matches the frontend domain
