# Since PWA development container
FROM mcr.microsoft.com/devcontainers/base:bookworm

# Japanese and emoji fonts so E2E screenshots render correctly
RUN apt-get update \
    && apt-get install -y --no-install-recommends fonts-noto-cjk fonts-noto-color-emoji \
    && apt-get clean && rm -rf /var/lib/apt/lists/*
