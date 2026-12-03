# Calorias

Plan de alimentación y entrenamiento según tus datos corporales. Ver `docs/plan.md`.

## Desarrollo
```bash
cp .env.example .env.local   # completar BETTER_AUTH_SECRET (openssl rand -base64 32)
npm install
npm run db:migrate           # crea la base local en ./data/pglite
npm run dev
```

Tests: `npm test` · Tipos: `npm run typecheck` · Lint: `npm run lint`
