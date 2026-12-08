# masmorra — regras para agentes

Pacote TypeScript que gera masmorras e salas táticas em grade. Consumidores: Códice (mapa revelado sala a sala) e Antares (combate tático). Contrato completo: `docs/FASE-12-MASMORRAS.md` no repo do Códice; tipos em `src/tipos.ts`.

- `src/tipos.ts` é o contrato: não mude sem o principal.
- Núcleo (`src/*.ts` fora de `src/desenho/`): puro, sem DOM, sem rede, sem `Math.random`, sem `Date`. Mesma entrada = mesma saída.
- RNG: mulberry32 com `hashSeed` FNV-1a (mesmo algoritmo do Antares, `src/game/procedural.ts`).
- Funções nunca mutam a entrada.
- `src/desenho/` pode usar `CanvasRenderingContext2D`, mas não importa nada de DOM global (recebe o contexto).
- Testes com vitest ao lado do código (`*.test.ts`). `npm test` e `npm run typecheck` verdes antes de cada commit.
- Microcommits em Conventional Commits, mensagens em pt-BR.
- Textos e nomes em pt-BR.
