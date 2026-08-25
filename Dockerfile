FROM node:22.19-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json eslint.config.mjs vitest.config.ts ./
COPY apps ./apps
COPY packages ./packages
COPY skills ./skills
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@enterprise-ai/api", "start"]
