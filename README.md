USE - https://main.d263k4bygp9fvi.amplifyapp.com
# Shopverse — Serverless Amazon-style E-Commerce Clone

A production-oriented, fully serverless Amazon-style store built to showcase modern
full-stack + cloud skills. Next.js 15 frontend, FastAPI-on-Lambda backend, single-table
DynamoDB, Cognito auth, S3 product images, and **real UPI payments via Razorpay (test
mode)** — all defined as code with **AWS CDK (Python)** and containerised with Docker.

> Everything runs on pay-per-use serverless services (no EC2/ECS/RDS), so idle cost is
> effectively **₹0**.

---

## Table of contents
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Single-table DynamoDB design](#single-table-dynamodb-design)
- [Run locally with Docker Compose](#run-locally-with-docker-compose)
- [Deploy to AWS with CDK](#deploy-to-aws-with-cdk)
- [Razorpay test setup](#razorpay-test-setup)
- [Cost notes](#cost-notes)
- [Teardown](#teardown)

---

## Architecture

```
                    ┌─────────────────────────────┐
   Browser ───────► │  AWS Amplify Hosting (SSR)   │   Next.js 15 App Router
        │           └──────────────┬──────────────┘
        │  Bearer idToken          │ client fetch (TanStack Query)
        │                          ▼
        │             ┌─────────────────────────┐
        │             │  API Gateway (HTTP API)  │
        │             └────────────┬─────────────┘
        │                          ▼
        │             ┌─────────────────────────────────────┐
        │             │  Lambda (Docker image, py3.12)       │
        │             │  FastAPI + Mangum + boto3            │
        │             └───┬───────────┬───────────┬──────────┘
        │                 ▼           ▼           ▼
        │           DynamoDB       S3 images   Razorpay API
        │        (single table)   (presigned)  (orders + verify)
        ▼
  ┌───────────────────┐
  │ Cognito User Pool │  signup / login / JWT; backend verifies via JWKS
  └───────────────────┘
```

- **Payments are verified server-side.** The backend creates a Razorpay order, the
  browser completes payment via Razorpay Checkout (UPI/card), and the order is only
  written to DynamoDB **after** the HMAC-SHA256 signature is verified.
- **Auth**: Cognito issues JWTs; the FastAPI dependency `get_current_user` validates the
  RS256 signature against the pool's JWKS. The `admin` Cognito group gates the admin area.

## Tech stack

| Layer            | Technology                                                        |
|------------------|-------------------------------------------------------------------|
| Frontend         | Next.js 15 (App Router), TypeScript (strict), Tailwind, shadcn/ui  |
| Forms / state    | React Hook Form + Zod, TanStack Query                             |
| Auth (client)    | AWS Amplify Auth (Cognito)                                        |
| Backend          | Python 3.12, FastAPI, Mangum, boto3 (mypy `strict`)              |
| Data             | DynamoDB (single-table, on-demand)                               |
| Auth (server)    | Cognito JWT validation (PyJWT + JWKS)                            |
| Payments         | Razorpay Checkout (test mode, UPI)                              |
| Infra as Code    | AWS CDK v2 (Python)                                              |
| Hosting          | Amplify Hosting (frontend) · Lambda + API Gateway (backend)      |
| Containers       | Multi-stage Docker (Lambda image + local dev images)            |

## Repository layout

```
.
├── docker-compose.yml         # local dev: DynamoDB Local + backend + frontend
├── .env.example               # root env (compose + CDK)
├── frontend/                  # Next.js 15 app
│   ├── Dockerfile             # multi-stage standalone build
│   └── src/{app,components,lib,hooks,providers,types}
└── backend/                   # FastAPI + CDK
    ├── Dockerfile             # AWS Lambda container image (py3.12)
    ├── Dockerfile.dev         # uvicorn dev image
    ├── app/
    │   ├── main.py            # FastAPI app + Mangum handler
    │   ├── core/              # config, Cognito JWT auth
    │   ├── db/                # single-table models + data access
    │   ├── routers/           # products, cart, orders, payments, admin
    │   ├── services/          # razorpay, s3, cart pricing
    │   └── seed/              # 28 products + seeders
    ├── tests/                 # pytest (auth, signatures, keys)
    └── infra/                 # AWS CDK v2 (Python) — Data/Api/Frontend stacks
```

## Single-table DynamoDB design

One table, `EcommerceTable`, with a `GSI1` overloaded index:

| Entity    | PK             | SK                        | GSI1PK           | GSI1SK              |
|-----------|----------------|---------------------------|------------------|---------------------|
| Product   | `PRODUCT#<id>` | `META`                    | `CATEGORY#<cat>` | `<price>#<id>`      |
| Cart item | `USER#<sub>`   | `CART#<productId>`        | –                | –                   |
| Order     | `USER#<sub>`   | `ORDER#<ts>#<orderId>`    | `ORDERSTATUS#<>` | `<ts>#<orderId>`    |
| Pending   | `USER#<sub>`   | `PENDING#<ref>`           | –                | –                   |

Access patterns: product detail (`GetItem`), listing/search/price/sort (small table
`Scan` + in-memory filter, or `GSI1` by category), cart (`Query begins_with CART#`),
order history (`Query begins_with ORDER#`, newest first). Prices are stored as whole
rupees; the GSI sort key zero-pads the price so lexical order equals numeric order.

## Run locally with Docker Compose

Prerequisites: Docker Desktop.

```bash
cp .env.example .env          # fill in the Razorpay keys (already pre-filled with test keys)
docker compose up --build
```

- Frontend → http://localhost:3000
- Backend (FastAPI docs) → http://localhost:8000/docs
- DynamoDB Local → port 8001 (table auto-created and seeded on startup)

Auth is **bypassed on the backend** locally (`DEV_NO_AUTH=true`) so you can browse the
catalogue and exercise every API from the Swagger docs immediately. For full sign-in /
cart / checkout in the browser, add the Cognito values from the deployed `DataStack` to
`.env` (`NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`) and restart —
the frontend then authenticates against the real Cognito pool.

### Backend tests / typecheck

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
pytest            # unit tests (auth, Razorpay signatures, key builders)
mypy app          # strict type check
```

## Deploy to AWS with CDK

### Prerequisites
- AWS CLI configured (`aws sts get-caller-identity` works), region **ap-south-1**.
- Docker Desktop **running** (CDK builds the Lambda container image locally).
- Node + AWS CDK CLI (`npm i -g aws-cdk`), Python 3.12+.
- A **GitHub Personal Access Token** (classic; scopes `repo`, `admin:repo_hook`,
  `workflow`) for the Amplify → GitHub connection.

### 1. Install CDK dependencies

```bash
cd backend/infra
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Set deployment environment

```bash
cd ../..                        # repo root
cp .env.example .env            # ensure Razorpay keys are set
export $(grep -v '^#' .env | xargs)   # or export the vars manually
export CDK_DEFAULT_ACCOUNT=935244547339
export CDK_DEFAULT_REGION=ap-south-1
```

### 3. Bootstrap (once per account/region)

```bash
cd backend/infra
cdk bootstrap aws://$CDK_DEFAULT_ACCOUNT/$CDK_DEFAULT_REGION
```

### 4. Deploy data + API

```bash
cdk deploy EcommerceDataStack        # DynamoDB, S3, Cognito
# Store the Razorpay secrets in SSM (SecureString):
aws ssm put-parameter --name /ecommerce/razorpay/secret --type SecureString \
    --value "$RAZORPAY_KEY_SECRET" --overwrite
aws ssm put-parameter --name /ecommerce/razorpay/webhook --type SecureString \
    --value "${RAZORPAY_WEBHOOK_SECRET:-none}" --overwrite

cdk deploy EcommerceApiStack         # builds the Lambda Docker image → ECR
```

Note the stack outputs (`UserPoolId`, `UserPoolClientId`, `ApiUrl`, `ImagesBucketName`).

### 5. Seed products into the deployed table

```bash
cd ../                                # backend/
source .venv/bin/activate             # backend venv with requirements installed
TABLE_NAME=EcommerceTable AWS_REGION=ap-south-1 python -m app.seed.seed
```

### 6. Push to GitHub + store the token

```bash
cd ../                                # repo root
git init && git add -A && git commit -m "Initial commit"
gh repo create shopverse --public --source=. --push     # or push to an existing repo

aws secretsmanager create-secret --name ecommerce/github-token \
    --secret-string "<YOUR_GITHUB_PAT>"
export GITHUB_REPO_URL=https://github.com/<you>/shopverse
```

### 7. Deploy the frontend (Amplify)

```bash
cd backend/infra && source .venv/bin/activate
cdk deploy EcommerceFrontendStack     # connects Amplify to the repo + builds
```

Amplify builds using the `NEXT_PUBLIC_*` env vars wired from the earlier outputs and
serves the SSR app at the `FrontendUrl` output.

### 8. Make yourself an admin (optional)

```bash
aws cognito-idp admin-add-user-to-group --user-pool-id <UserPoolId> \
    --username <your-email> --group-name admin
```

## Razorpay test setup

The repo ships with working **test-mode** keys. To use your own:

1. Create a free account at https://razorpay.com and stay in **Test Mode**.
2. Settings → API Keys → **Generate Test Key** → copy the `key_id` (`rzp_test_…`) and
   `key_secret`.
3. Put `key_id` in `NEXT_PUBLIC_RAZORPAY_KEY_ID` / `RAZORPAY_KEY_ID`, and `key_secret` in
   `RAZORPAY_KEY_SECRET` (and the SSM SecureString on AWS).
4. At checkout, choose **UPI** and use the test VPA **`success@razorpay`** to simulate a
   successful payment (or `failure@razorpay` to test failure). No real money moves.

## Cost notes

All services are pay-per-use and sit within/near the AWS Free Tier for demo traffic:

| Service        | Pricing model                    | Demo cost      |
|----------------|----------------------------------|----------------|
| Lambda         | per request + GB-s (free tier)   | ~₹0            |
| API Gateway    | HTTP API per request             | ~₹0            |
| DynamoDB       | on-demand per request            | ~₹0            |
| Cognito        | free ≤ 50k MAU                    | ₹0             |
| S3             | storage + requests               | pennies        |
| Amplify        | build minutes + hosting          | small          |

Expected idle cost ≈ **₹0**, low traffic ≈ **₹0–150/month**.

## Teardown

```bash
cd backend/infra && source .venv/bin/activate
cdk destroy --all
# Then remove leftovers:
aws ssm delete-parameter --name /ecommerce/razorpay/secret
aws ssm delete-parameter --name /ecommerce/razorpay/webhook
aws secretsmanager delete-secret --secret-id ecommerce/github-token --force-delete-without-recovery
# (S3 bucket + DynamoDB table are auto-deleted; delete the Amplify app / GitHub repo if desired.)
```

---

Built as a portfolio project. Payments run exclusively in Razorpay **test mode**.
