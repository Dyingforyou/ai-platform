# Operations

## Backup

```bash
pg_dump "$DATABASE_URL" --format=custom --file=enterprise-ai.dump
tar -czf enterprise-ai-skills.tgz skills/
```

Environment configuration and referenced model API-key environment variables must be backed up in the organization secret manager; never store their values in this repository.

## Restore

```bash
createdb enterprise_ai
pg_restore --dbname="$DATABASE_URL" enterprise-ai.dump
tar -xzf enterprise-ai-skills.tgz
```

After restore, run `pnpm db:migrate`, restart API/agentd/Web, and verify `/api/v1/health`, login, conversation history, model connection, and one Skill-backed run.

## Production baseline

Change seed passwords, `COOKIE_SECRET`, and `MODEL_CREDENTIAL_KEY`; use HTTPS, restrict PostgreSQL network access, and set `NODE_ENV=production`.

## External model credentials

Set `MODEL_CREDENTIAL_KEY` to an independent random secret of at least 32 characters before adding external model API keys. Keys entered in the administration UI are encrypted with AES-256-GCM and only decrypted inside the API process when testing or invoking a model. Back up this key separately from PostgreSQL. Losing it makes stored provider credentials unrecoverable; rotating it currently requires re-entering every external API key. Environment-variable references remain supported for secret-manager based deployments.
