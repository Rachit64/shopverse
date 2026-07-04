# syntax=docker/dockerfile:1
# Production AWS Lambda container image (Python 3.12) — built and pushed by CDK.
# Multi-stage: deps are installed in a builder layer so the final image carries
# only site-packages + app code (no pip cache).

FROM public.ecr.aws/lambda/python:3.12 AS builder
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt -t /python-deps

FROM public.ecr.aws/lambda/python:3.12
# Copy pre-built dependencies and application code into the Lambda task root.
COPY --from=builder /python-deps ${LAMBDA_TASK_ROOT}
COPY app ${LAMBDA_TASK_ROOT}/app

# FastAPI app wrapped by Mangum → app/main.py:handler
CMD ["app.main.handler"]
