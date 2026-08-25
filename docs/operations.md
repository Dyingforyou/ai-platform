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

Change seed passwords and `COOKIE_SECRET`, use HTTPS, restrict PostgreSQL network access, set `NODE_ENV=production`, and inject model credentials through `MODEL_API_KEY_<MODEL_ID>`-style environment references.
