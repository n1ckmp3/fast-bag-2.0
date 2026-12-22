# Backend — FAST BAG 2.0

API de demonstração do **FAST BAG 2.0 — PROTÓTIPO**, com o fluxo completo do totem: identificação do passageiro, consulta de reserva fictícia, check-in simulado, **impressão e reimpressão simulada do cartão de embarque**, validação de bagagens, emissão/impressão simulada de etiquetas, histórico de operações e conclusão do atendimento. Inclui também o **formulário público de reserva** (compra simulada em `/reservar`) e a regra de **atendimento único por reserva** (proteção contra reuso do código para fraude/reimpressão).

> **Aviso:** projeto independente, sem qualquer vínculo com a GOL Linhas Aéreas. Todos os passageiros, voos, localizadores, poltronas, valores, cartões de embarque, etiquetas e regras de bagagem são fictícios e existem apenas para demonstração.

**Status:** **Etapa 7 de 7 concluída — v0.7.0**, com os incrementos de **impressão simulada do cartão de embarque** (`POST …/boarding-pass/print`), **formulário público de reserva** (`GET /api/demo/reservation-options` e `POST /api/reservations`) e **atendimento único** (`409 ATTENDANCE_ALREADY_DONE`).

---

## Tecnologias

- **Node.js 24+** com TypeScript (`NodeNext`, modo estrito, `noUncheckedIndexedAccess`).
- **Express 5** para as rotas HTTP.
- **`node:sqlite`** nativo (`DatabaseSync`) — sem ORM e sem dependência binária externa.
- **tsx** para desenvolvimento e execução de scripts; **vitest + supertest** para os testes.
- Validação manual de entrada (sem biblioteca de schema) e respostas de erro padronizadas.

## Como rodar

```powershell
cd fast-bag-2.0\backend
npm install
npm run dev
```

A API sobe em `http://127.0.0.1:3001` e escuta apenas na interface local. Na primeira execução o banco `data/fast-bag.sqlite` é criado, o schema é aplicado e as 8 reservas fictícias são inseridas (seed idempotente). Se o arquivo já existia com um seed antigo (sem as bagagens de `FB1004`/`FB1008`, sem os check-ins/cartões impressos iniciais ou sem os logs correspondentes), pare o servidor e rode `npm run db:reset` para recriá-lo.

> **Dica no Windows/PowerShell:** use `npm.cmd` caso o PowerShell bloqueie `npm.ps1` (ex.: `npm.cmd run dev`).

### Scripts

| Script | O que faz |
| --- | --- |
| `npm run dev` | Sobe a API com `tsx watch` em `http://127.0.0.1:3001`. |
| `npm run typecheck` | Verifica os tipos com `tsc --noEmit`. |
| `npm test` | Executa a suíte (vitest + supertest). |
| `npm run build` | Compila para `dist/`. |
| `npm start` | Executa o build (`node dist/server.js`). |
| `npm run db:reset` | Apaga o arquivo SQLite e recria schema + seed. |

Na raiz do projeto, `npm run dev` inicia API e frontend juntos (via `concurrently`), e `npm run db:reset` repassa o comando para cá.

---

## Estrutura

```text
backend/
├── src/
│   ├── config.ts                         # host, porta e caminho do SQLite
│   ├── app.ts                            # monta Express, JSON (16 KB), rotas /api e erros
│   ├── server.ts                         # listen + encerramento gracioso
│   ├── domain/
│   │   ├── errors.ts                     # AppError (código + status HTTP)
│   │   ├── types.ts                      # contratos internos e DTOs públicos
│   │   ├── baggageRules.ts               # regras FICTÍCIAS de bagagem (limites, descrições, validação)
│   │   ├── qr.ts                         # leitura/validação do QR demonstrativo e do localizador
│   │   ├── demoSchedule.ts               # partidas fictícias futuras no fuso America/Sao_Paulo
│   │   ├── reservationEligibility.ts     # elegibilidade (apenas CONFIRMED segue)
│   │   ├── reservationForm.ts            # catálogo de destinos/tarifas e validação do formulário
│   │   ├── reservationMapper.ts          # registro do banco → DTO público (sem ids internos)
│   │   ├── tagCode.ts                    # geração/validação do código FB2 + 7 dígitos
│   │   └── ...
│   ├── database/
│   │   ├── schema.ts                     # tabelas e índices
│   │   ├── seed.ts                       # 8 reservas fictícias + check-ins, cartões e logs iniciais
│   │   ├── index.ts                      # openDatabase()
│   │   ├── reset.ts                      # script db:reset
│   │   ├── reservationRepository.ts      # consultas de reservas
│   │   ├── baggageRepository.ts          # bagagens contratadas e etiquetas emitidas
│   │   └── operationLogRepository.ts     # logs de operação e eventos públicos
│   ├── services/
│   │   ├── reservationService.ts         # carregamento, elegibilidade e DTO da reserva
│   │   ├── checkInService.ts             # Etapa 3 — check-in transacional
│   │   ├── boardingPassService.ts        # impressão/reimpressão simulada do cartão de embarque
│   │   ├── baggageTagService.ts          # Etapas 4/5 — emissão, consulta e impressão simulada de etiquetas
│   │   ├── reservationFormService.ts     # criação de reserva pelo formulário público (compra simulada)
│   │   ├── attendanceService.ts          # Etapa 6 — histórico e conclusão do atendimento
│   │   ├── PrinterService/
│   │   │   ├── types.ts                  # interface PrinterService, jobs de cartão e de etiquetas
│   │   │   ├── SimulatedPrinterService.ts# jobs fictícios (PRT-YYMMDD-NNNN), sem hardware
│   │   │   └── index.ts
│   │   └── SabreIntegration/
│   │       ├── types.ts                  # interface SabreIntegration
│   │       ├── SimulatedSabreIntegration.ts
│   │       └── index.ts
│   ├── routes/
│   │   └── apiRouter.ts                  # endpoints /api/* (API_VERSION 0.7.0, estágio 7)
│   └── middleware/
│       └── errorHandler.ts               # JSON de erro padronizado
├── tests/
│   ├── api.test.ts                       # contrato HTTP, saúde, privacidade e seed
│   ├── domain.test.ts                    # QR, elegibilidade, bagagem, etiqueta e formulário
│   ├── flow.test.ts                      # fluxo completo, cartão de embarque, erros e atomicidade
│   └── form.test.ts                      # formulário público, reserva criada e atendimento único
├── data/                                 # SQLite gerado em tempo de execução (ignorado no git)
├── package.json
└── tsconfig.json
```

## Banco de dados

| Tabela | Papel |
| --- | --- |
| `Passengers` | Passageiros fictícios. |
| `Flights` | Voos fictícios (número, origem, destino, partida em ISO UTC). |
| `Reservations` | Localizador, passageiro, voo, poltrona, status, motivo e cenário de demonstração. |
| `CheckIns` | Check-ins realizados (seed e `POST …/check-in`). |
| `BaggageServices` | Bagagens contratadas/pagas por categoria, disponibilidade no totem e valor fictício por unidade. |
| `BaggageTags` | Etiquetas demonstrativas emitidas (`FB2` + 7 dígitos, status `ISSUED`). |
| `OperationLogs` | Auditoria/histórico: `event_type`, `description`, `metadata_json` (interno) e `created_at`. |

As partidas são geradas em relação à data atual no fuso `America/Sao_Paulo`, então a demonstração sempre mostra voos futuros. Para regerar as datas, execute `npm run db:reset`.

### Reservas fictícias (seed)

Todos os voos são fictícios, têm prefixo **G3** e partem de **CGH — São Paulo (Congonhas)**. Os números de voo e destinos foram escolhidos como referência plausível de rotas reais da GOL a partir de Congonhas; horários, datas, passageiros, poltronas, localizadores, valores e regras são inventados.

| Código | Passageiro | Voo | Rota | Partida (+dias) | Poltrona | Status | Bagagens no seed | Check-in / cartão no seed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `FB1001` | Ana Beatriz Souza | G3 1032 | CGH → SDU | +1 dia, 14:35 | 12A | Confirmada | 1 grande paga (R$ 95,00) | **Sim** (95 min atrás) + cartão impresso (1 via) |
| `FB1002` | Bruno Carvalho Lima | G3 1632 | CGH → SSA | +2 dias, 09:20 | 18C | Confirmada | 1 grande paga (R$ 95,00) | Não |
| `FB1003` | Carla Mendes Oliveira | G3 1312 | CGH → CNF | +3 dias, 16:10 | 22F | Confirmada | Nenhuma | Não |
| `FB1004` | Diego Fernandes Rocha | G3 1280 | CGH → POA | +4 dias, 11:45 | 8A | Confirmada | 1 pequena (R$ 45,00) + 2 grandes (R$ 95,00) | Não |
| `FB1005` | Elisa Martins Pereira | G3 1614 | CGH → REC | +5 dias, 07:30 | 3A | Confirmada | 1 especial paga (R$ 135,00) | **Sim** (26 h atrás) + cartão impresso (1 via) |
| `FB1006` | Felipe Augusto Nunes | G3 1254 | CGH → FLN | +2 dias, 18:00 | — | **Cancelada** | — | — |
| `FB1007` | Gabriela Santana Ribeiro | G3 1402 | CGH → BSB | +3 dias, 13:15 | — | **Inelegível** | — | — |
| `FB1008` | Helena Duarte Campos | G3 1446 | CGH → GIG | +4 dias, 20:05 | 27A | Confirmada | 1 pequena **indisponível no totem** (balcão) | Não |

Cenários de demonstração embutidos:
- `FB1001` e `FB1005` já têm check-in **e** cartão de embarque impresso no seed: cada um gera dois logs (`CHECK_IN_COMPLETED` e `BOARDING_PASS_PRINTED`), totalizando **4 logs iniciais**. É por isso que o QR Code só existe para quem já fez check-in;
- `FB1004` exercita o limite por categoria (2 grandes) e a emissão em duas etapas (“Adicionar mais bagagens”);
- `FB1008` tem bagagem paga porém marcada com `is_available = 0`, devendo ser entregue no balcão;
- `FB1006` e `FB1007` bloqueiam qualquer operação com `409 RESERVATION_NOT_ELIGIBLE`.

Regra de elegibilidade: apenas reservas `CONFIRMED` podem fazer check-in, imprimir cartão de embarque, despachar bagagens, imprimir etiquetas e concluir; `CANCELLED` e `INELIGIBLE` retornam `allowed: false` com o motivo.

> **Além das 8 reservas do seed**, o formulário público (`POST /api/reservations`) cria novas reservas fictícias no mesmo banco, com código `FB` + 4 caracteres, voo `G3` único (partida futura), poltrona e, opcionalmente, 1 bagagem grande paga. Elas nascem sem check-in, sem logs e com atendimento em aberto. `npm run db:reset` remove todas e restaura apenas o seed.

> **Roteiro do frontend:** QR Code de reserva com check-in feito segue direto para bagagens; código manual sem check-in abre a confirmação de check-in e, ao confirmar, imprime o cartão; código manual com check-in feito também segue direto para bagagens.

### Confidencialidade

- Não existe rota de listagem de reservas: `GET /api/demo/reservations` responde `404 NOT_FOUND`.
- `SabreIntegration` expõe apenas busca individual (`identifyByQrPayload` e `identifyByBookingCode`).
- Os códigos `FB1001`–`FB1008` servem apenas para teste e documentação; a interface do totem não os lista.
- As respostas nunca incluem identificadores internos (`internalId`, `passengerId`, `flightId`, `reservationId`, `baggageServiceId`) nem `metadata_json` dos logs.
- O histórico (`GET …/history`) retorna apenas eventos da própria reserva identificada.

## Integrações simuladas

### Sabre — `SimulatedSabreIntegration`

`SabreIntegration` é uma interface com `provider`, `identifyByQrPayload` e `identifyByBookingCode`. A única implementação é `SimulatedSabreIntegration`, que consulta **apenas o SQLite de demonstração** e expõe `provider: "SIMULATED"` no `/api/health`.

- O contrato não possui listagem de reservas: por confidencialidade, o totem só conhece a reserva que o passageiro identifica.
- Sem credenciais reais no repositório.
- Sem automação de tela do Sabre ou acesso a sistemas corporativos.
- Uma integração real futura dependerá de API oficial e autorização expressa, entrando no lugar da implementação simulada.

### Impressora — `SimulatedPrinterService`

`PrinterService` é uma interface com `provider` e dois métodos:

- `printBaggageTags({ bookingCode, tagCodes })` → job de etiquetas (`tagCodes`, `message`);
- `printBoardingPass({ bookingCode, passengerName, flightNumber, originCode, destinationCode, seat })` → job de cartão de embarque (`passengerName`, `seat`, `message`).

A única implementação é `SimulatedPrinterService`:

- aguarda `150 ms` (apenas para tornar o estado de carregamento perceptível na interface);
- gera um job fictício `PRT-YYMMDD-NNNN`;
- mensagens: *“Impressão simulada do cartão de embarque da reserva X concluída. Nenhuma impressora física foi acionada.”* e *“Impressão simulada de N etiqueta(s) da reserva X concluída. Nenhuma impressora física foi acionada.”*;
- não acessa hardware, spooler ou driver; expõe `provider: "SIMULATED"` no `/api/health`.

## Regras fictícias de bagagem

Definidas em `src/domain/baggageRules.ts`. **Não representam a política comercial real da GOL.**

| Categoria | Rótulo | Descrição exibida | Máximo por reserva | Preço fictício (seed) |
| --- | --- | --- | --- | --- |
| `SMALL` | Bagagem pequena | Mala pequena de bordo · até 12 kg · 35 × 55 × 25 cm | 2 | R$ 0,00 (incluída na tarifa doméstica) |
| `LARGE` | Bagagem grande | Mala despachada · até 23 kg · 80 × 50 × 28 cm | 2 | R$ 175,00 / unidade (referência GOL, 1ª bagagem nacional +48h) |
| `SPECIAL` | Bagagem diferenciada | Pranchas, equipamentos esportivos e instrumentos fora do padrão · até 23 kg · até 292 cm (A+B+C) | 2 | R$ 195,00 / volume (referência GOL, voo nacional) |

- O totem só despacha o que já está **contratado** na reserva (`BaggageServices`); não há venda de bagagem adicional.
- Categorias com `is_available = 0` não podem ser despachadas no totem e recebem a nota *“Disponível apenas no balcão de atendimento.”* (`requiresCounter: true` no resumo).
- `quantity_remaining` = mínimo entre `quantity_contracted` (respeitando o teto da categoria) e o que ainda não foi despachado (`BaggageTags` com status `ISSUED`), ou `0` quando indisponível.
- A quantidade por seleção deve ser inteira, de `1` a `10`, com **no máximo uma entrada por categoria**; o limite efetivo é validado no servidor.
- Os valores por unidade são apenas ilustrativos (“valor fictício já pago”); **nenhuma cobrança é feita**.
- A emissão é **atômica**: se qualquer item da seleção falhar na validação, nenhuma etiqueta é emitida e nenhum log é gravado.

## Cartão de embarque (impressão e reimpressão simuladas)

- O cartão de embarque só pode ser impresso depois do check-in (`409 CHECK_IN_REQUIRED` caso contrário) e exige reserva elegível (`409 RESERVATION_NOT_ELIGIBLE`).
- Cada chamada de `POST …/boarding-pass/print` gera um job `PRT-YYMMDD-NNNN` (cartão do passageiro, poltrona e mensagem) e grava um log `BOARDING_PASS_PRINTED` com `createdAt = job.printedAt`.
- `printCount` = quantidade de logs `BOARDING_PASS_PRINTED` da reserva; a primeira chamada é a via 1 e as seguintes são reimpressões (2, 3, …). O seed já conta 1 via para `FB1001` e `FB1005`.
- A impressão do cartão **não** emite etiquetas de bagagem, e vice-versa.
- No totem, o painel de reimpressão (cartão e etiquetas) só aparece **antes** da conclusão do atendimento; depois de concluído, o frontend não exibe mais essas ações. A API continua aceitando reimpressões por chamada direta (enquanto a reserva tiver check-in), o que mantém o contrato independente da interface.

## Etiquetas e impressão simulada

- Código gerado no padrão **`FB2` + 7 dígitos** (ex.: `FB2198077`), único na tabela `BaggageTags`. Não é um código IATA real e não tem validade para embarque.
- A numeração de exibição (`sequence`) segue a ordem de emissão da reserva; a categoria acompanha o rótulo legível (`categoryLabel`).
- `GET …/tags` devolve as etiquetas emitidas, `printedAt` (última impressão) e `printCount` (quantidade de jobs `TAGS_PRINTED`).
- `POST …/tags/print` reimprime as etiquetas com status `ISSUED` (a reimpressão é permitida e gera novo job/log), com atraso simulado de 150 ms.
- Sem etiquetas emitidas, a impressão retorna `409 TAGS_NOT_ISSUED`.

## Formulário público de reserva (compra simulada)

- `GET /api/demo/reservation-options` expõe somente dados públicos: origem **CGH — São Paulo**, 8 destinos pré-selecionados com tarifa fictícia em centavos, `baggageOptions` (3 opções, cada uma com rótulo, descrição, **regras** e preço) e `excessBaggage` (regras + preço). Valores e regras usam como referência as regras oficiais da GOL para voos nacionais:
  - `SMALL` — **Bagagem pequena**: mala pequena de bordo até 12 kg e 35 × 55 × 25 cm; incluída nas tarifas domésticas (Light, Classic, Flex) → **R$ 0,00** (incluída); não admite excesso;
  - `LARGE` — **Bagagem grande**: mala despachada até 23 kg e 80 × 50 × 28 cm → **R$ 175,00** (1ª bagagem nacional com +48h; tabela oficial varia até R$ 300 conforme antecedência/canal);
  - `SPECIAL` — **Bagagem diferenciada**: pranchas/equipamentos esportivos/instrumentos fora do padrão, até 23 kg e 292 cm (A+B+C), em caixa/estojo rígido → **R$ 195,00** por volume (voos nacionais; até 3 pranchas por case, bicicleta sem motor com pneus murchos etc.);
  - `EXCESS` — **Excesso de bagagem (23 a 32 kg)** → **R$ 275,00** (regra oficial: R$ 275,00 de 23–32 kg e R$ 350,00 de 33–45 kg); só pode ser adicionado com bagagem grande ou diferenciada.
- `POST /api/reservations` recebe `{ passengerName, destinationCode, baggageItems, excessBaggage }`:
  - `passengerName`: texto de 2 a 80 caracteres (letras, acentos, espaços, hífen, apóstrofo ou ponto), normalizado (trim + espaços colapsados);
  - `destinationCode`: precisa ser **um dos destinos do catálogo** (lista fechada; não há texto livre);
  - `baggageItems`: array (pode ser vazio) com até uma entrada por categoria, cada uma com `category` (`SMALL`, `LARGE` ou `SPECIAL`) e `quantity` inteira de 1 a 2 (`maxQuantity`); pode combinar categorias (ex.: 2 pequenas + 1 grande). Cada linha vira um registro em `BaggageServices` com `quantity_contracted = quantity_paid = quantity` e o preço unitário da tabela; o cenário descreve as quantidades (ex.: `2 bagagens pequenas, 1 bagagem grande`);
  - `excessBaggage`: booleano; `true` só é aceito se houver ao menos uma bagagem `LARGE` ou `SPECIAL` (registrado no cenário da reserva e no total; não cria uma etiqueta adicional).
- A criação roda em transação e gera: passageiro, voo `G3 NNNN` **único** (partida futura calculada em `America/Sao_Paulo`), poltrona fictícia, reserva `CONFIRMED` com código **`FB` + 4 caracteres** (alfabeto sem `I/O/0/1`) único, cenário `Reserva criada no formulário · …` e, se escolhido, a bagagem. Nada é cobrado e nenhum dado real é usado.
- **Expiração automática:** reservas criadas pelo formulário recebem `expires_at` (padrão **120 minutos**, configurável por `DEMO_RESERVATION_TTL_MINUTES`). Um middleware no início de `/api` chama `purgeExpiredReservations(db)` em toda requisição: reservas vencidas são removidas em transação junto com bagagens, etiquetas, check-ins, logs, passageiro e voo órfãos. Reservas do seed têm `expires_at = NULL` e nunca expiram; um código expirado passa a responder `404 RESERVATION_NOT_FOUND`. A tabela `Reservations` ganhou a coluna `expires_at` (com migração automática para bancos existentes).
- Resposta `201`: `{ reservation: <DTO identificado>, purchase: { fareCents, baggageCents, excessCents, totalCents, baggageCategory, excessBaggage }, qrPayload, expiresAt }`. A reserva criada já pode ser identificada por `GET /api/reservations/:code` ou pelo QR demonstrativo (`FASTBAG2:DEMO:{code}`) enquanto não expirar, e percorre normalmente check-in, cartão, bagagens, etiquetas, impressão e conclusão.
- Validações retornam `400 VALIDATION_ERROR` com mensagem específica (nome ausente/inválido, destino fora da lista, categoria inválida, excesso sem grande/diferenciada ou excesso não booleano).
- O catálogo, as tarifas aéreas e os preços de bagagem do formulário são **fictícios/simulados** e existem apenas no código do protótipo; os valores de bagagem são referências públicas da GOL para voos nacionais, sem qualquer vínculo ou cobrança real. O formulário não lista nem expõe reservas existentes.

## Atendimento único por reserva

Cada reserva pode passar pelo atendimento **uma única vez** no totem — proteção contra fraude/reimpressão por terceiros que obtenham o código.

- O DTO público inclui `attendance: { status: 'COMPLETED' | 'NOT_COMPLETED', completedAt: string | null }`, derivado do log `ATTENDANCE_COMPLETED`.
- Depois de concluído, qualquer tentativa de operação na reserva retorna `409 ATTENDANCE_ALREADY_DONE` (*“O atendimento desta reserva já foi concluído e não pode ser realizado novamente pelo totem.”*): `POST …/check-in`, `POST …/boarding-pass/print`, `POST …/tags`, `POST …/tags/print` e `POST …/attendance/complete`. Nenhum log, etiqueta ou via extra é gravado.
- As leituras (`GET /api/reservations/:code`, `GET …/history`, `GET …/tags`, `POST /api/identification/qr`) continuam funcionando para a interface identificar a reserva e exibir a tela de bloqueio **“Atendimento já concluído”**.
- O bloqueio só ocorre **depois** da conclusão: durante o atendimento em aberto, o cartão e as etiquetas podem ser reimpressos quantas vezes forem necessárias (ex.: impressora travou), e o histórico registra cada via.
- Reservas do seed começam com `NOT_COMPLETED`; reservas criadas pelo formulário também. `db:reset` limpa tudo.

## Histórico de operações (`OperationLogs`)

Eventos registrados automaticamente:

| `eventType` | Quando | `description` (exemplo) |
| --- | --- | --- |
| `CHECK_IN_COMPLETED` | Check-in confirmado (seed ou `POST …/check-in`) | `Check-in confirmado.` |
| `BOARDING_PASS_PRINTED` | Impressão/reimpressão simulada do cartão (seed ou `POST …/boarding-pass/print`) | `Cartão de embarque enviado para impressão simulada.` |
| `TAGS_ISSUED` | Emissão de etiquetas | `2 etiquetas emitidas: 1 bagagem grande, 1 bagagem pequena.` |
| `TAGS_PRINTED` | Impressão simulada das etiquetas (1 log por job) | `Etiquetas enviadas para impressão simulada (2 etiquetas).` |
| `ATTENDANCE_COMPLETED` | Conclusão do atendimento | `Atendimento concluído no totem.` |

- `metadata_json` guarda dados internos de auditoria (horários, `tagCodes`, `jobId`, `provider`, `seat`, `passengerName`, `tagsIssued`, `tagsPrinted`, `boardingPassPrinted`, `source: "seed"`) e **nunca** é enviado ao totem.
- `GET …/history` retorna `{ eventType, description, createdAt }` em ordem cronológica, apenas da reserva identificada. O frontend exibe a lista com os eventos mais recentes primeiro.
- O seed de `FB1001` e `FB1005` inclui `CHECK_IN_COMPLETED` + `BOARDING_PASS_PRINTED`; as demais reservas começam sem logs.

## API

Base: `http://127.0.0.1:3001/api`. O frontend em desenvolvimento acessa via proxy do Vite (`/api` → `http://127.0.0.1:3001`). Todas as respostas de sucesso seguem `{ "data": ... }`.

### `GET /api/health`

```json
{
  "data": {
    "status": "ok",
    "service": "fast-bag-api",
    "version": "0.7.0",
    "stage": 7,
    "sabre": { "provider": "SIMULATED" },
    "printer": { "provider": "SIMULATED" },
    "database": { "engine": "sqlite", "status": "ok" },
    "timestamp": "2026-12-22T07:36:21.396Z"
  }
}
```

> **Sem listagem pública:** `GET /api/demo/reservations` responde `404` com código `NOT_FOUND`. A única forma de obter dados de uma reserva é identificá-la pelo QR Code demonstrativo ou pelo localizador.

### `GET /api/demo/reservation-options`

Opções públicas do formulário de reserva (`/reservar`). Resposta `200`:

```json
{
  "data": {
    "origin": { "code": "CGH", "city": "São Paulo" },
    "destinations": [
      { "code": "SDU", "city": "Rio de Janeiro", "fareCents": 28900 },
      { "code": "SSA", "city": "Salvador", "fareCents": 64900 },
      { "code": "CNF", "city": "Belo Horizonte", "fareCents": 34900 },
      { "code": "POA", "city": "Porto Alegre", "fareCents": 42900 },
      { "code": "REC", "city": "Recife", "fareCents": 79900 },
      { "code": "FLN", "city": "Florianópolis", "fareCents": 39900 },
      { "code": "BSB", "city": "Brasília", "fareCents": 45900 },
      { "code": "GIG", "city": "Rio de Janeiro", "fareCents": 29900 }
    ],
    "baggageOptions": [
      { "category": "SMALL", "label": "Bagagem pequena", "description": "Mala pequena de bordo · até 12 kg · 35 × 55 × 25 cm", "rules": "Mala pequena (de cabine) ...", "priceCents": 0, "quantity": 1 },
      { "category": "LARGE", "label": "Bagagem grande", "description": "Mala despachada · até 23 kg · 80 × 50 × 28 cm", "rules": "Mala despachada ... R$ 175,00 ...", "priceCents": 17500, "quantity": 1 },
      { "category": "SPECIAL", "label": "Bagagem diferenciada", "description": "Pranchas, equipamentos esportivos, instrumentos e itens fora do padrão · até 23 kg · até 292 cm (A+B+C)", "rules": "Para itens fora do padrão ... R$ 195,00 por volume ...", "priceCents": 19500, "quantity": 1 }
    ],
    "excessBaggage": {
      "category": "EXCESS",
      "label": "Excesso de bagagem (23 a 32 kg)",
      "description": "Para bagagem grande ou bagagem diferenciada acima de 23 kg",
      "rules": "Cobrança de excesso de peso da GOL em voos nacionais: R$ 275,00 ... R$ 350,00 ...",
      "priceCents": 27500
    },
    "disclaimer": "Compra simulada para demonstração: nenhuma cobrança é feita, nenhuma passagem real é emitida e todos os dados são fictícios. Valores e regras de bagagem usam como referência as regras oficiais da GOL para voos nacionais."
  }
}
```

### `POST /api/reservations`

Cria uma reserva fictícia a partir do formulário público (compra simulada). Corpo:

```json
{ "passengerName": "Maria Clara Souza", "destinationCode": "GIG", "baggageItems": [{ "category": "SMALL", "quantity": 1 }, { "category": "LARGE", "quantity": 1 }], "excessBaggage": true }
```

Resposta `201`:

```json
{
  "data": {
    "reservation": { "...": "DTO identificado da reserva criada (attendance NOT_COMPLETED, checkIn NOT_CHECKED_IN, baggage com 1 LARGE se escolhida)" },
    "purchase": { "fareCents": 29900, "baggageCents": 17500, "excessCents": 27500, "totalCents": 74900, "baggageItems": [{ "category": "SMALL", "quantity": 1 }, { "category": "LARGE", "quantity": 1 }], "excessBaggage": true },
    "qrPayload": "FASTBAG2:DEMO:FB7K2M",
    "expiresAt": "2026-12-22T11:00:00.000Z"
  }
}
```

- Gera código `FB` + 4 caracteres, voo `G3` único, poltrona e partida futura; inclui as bagagens de `baggageItems` (quantidades 1–2 por categoria, combináveis) e excesso quando `excessBaggage: true` (somente com `LARGE`/`SPECIAL`). `expiresAt` define quando a reserva será removida automaticamente (padrão 2 horas).
- Nome inválido, destino fora da lista, categoria/quantidade inválida (0, 3+, não inteira, repetida), excesso sem grande/diferenciada ou `excessBaggage` não booleano → `400 VALIDATION_ERROR`.
- Não há cobrança, emissão real ou listagem de reservas; os valores são fictícios (referências públicas da GOL para bagagem em voos nacionais).

### `POST /api/identification/qr`

Simula a leitura do QR Code demonstrativo. Corpo: `{ "payload": "FASTBAG2:DEMO:FB1001" }`. O formato do payload é `FASTBAG2:DEMO:{bookingCode}` (ex.: `FASTBAG2:DEMO:FB1001` para Ana Beatriz Souza · CGH → SDU · G3 1032).

Formatos aceitos pelo payload (sem distinção de maiúsculas/minúsculas no prefixo):

- `FASTBAG2:DEMO:FB1001`
- `fastbag2://demo/FB1001`
- `{"type":"FASTBAG2_DEMO","bookingCode":"FB1001"}`

Resposta `200`: `{ "data": <reserva identificada> }` (mesmo formato de `GET /api/reservations/:bookingCode`).

### `GET /api/reservations/:bookingCode`

Consulta uma reserva fictícia pelo localizador (6 letras/números, normalizado para maiúsculas). Exemplo: `GET /api/reservations/fb1002`.

Resposta `200` (exemplo com o seed de `FB1002`):

```json
{
  "data": {
    "bookingCode": "FB1002",
    "passengerName": "Bruno Carvalho Lima",
    "flightNumber": "G3 1632",
    "origin": { "code": "CGH", "city": "São Paulo" },
    "destination": { "code": "SSA", "city": "Salvador" },
    "departureAt": "2026-12-24T12:20:00.000Z",
    "reservationStatus": "CONFIRMED",
    "checkInStatus": "NOT_CHECKED_IN",
    "demoScenario": "Sem check-in · bagagem grande paga",
    "isDemo": true,
    "seat": "18C",
    "eligibility": { "allowed": true, "reason": null },
    "checkIn": { "status": "NOT_CHECKED_IN", "checkedInAt": null },
    "attendance": { "status": "NOT_COMPLETED", "completedAt": null },
    "baggage": {
      "items": [
        {
          "category": "LARGE",
          "label": "Bagagem grande",
          "description": "Mala de porão · até 23 kg",
          "quantityContracted": 1,
          "quantityPaid": 1,
          "quantityDispatched": 0,
          "quantityRemaining": 1,
          "unitPriceCents": 9500,
          "isAvailable": true,
          "maxPerReservation": 2,
          "note": null
        }
      ],
      "totalContracted": 1,
      "totalDispatched": 0,
      "canDispatchMore": true,
      "hasIssuedTags": false,
      "requiresCounter": false
    }
  }
}
```

Identificadores internos (`internalId`, `passengerId`, `flightId`) não são expostos. Apenas a reserva identificada é retornada.

Itens de bagagem indisponíveis no totem trazem `isAvailable: false`, `quantityRemaining: 0` e `note: "Disponível apenas no balcão de atendimento."`; nesse caso o resumo também indica `requiresCounter: true`.

### `POST /api/reservations/:bookingCode/check-in`

Confirma o check-in de uma reserva `CONFIRMED` que ainda não tenha check-in. Grava em `CheckIns` e registra `CHECK_IN_COMPLETED` em `OperationLogs` na mesma transação. Resposta `200`: `{ "data": <reserva identificada atualizada> }` (com `checkIn.status: "CHECKED_IN"` e `checkIn.checkedInAt`).

- Reserva já com check-in (inclusive vinda do seed): `409 CHECK_IN_ALREADY_DONE`.
- Reserva cancelada/inelegível: `409 RESERVATION_NOT_ELIGIBLE` com o motivo.
- Atendimento já concluído: `409 ATTENDANCE_ALREADY_DONE`.

### `POST /api/reservations/:bookingCode/boarding-pass/print`

Envia o cartão de embarque do passageiro para a impressora simulada e registra `BOARDING_PASS_PRINTED`. Corpo vazio. Pode ser chamado várias vezes (reimpressão).

Resposta `200`:

```json
{
  "data": {
    "job": {
      "jobId": "PRT-261222-0417",
      "provider": "SIMULATED",
      "printedAt": "2026-12-22T08:00:05.000Z",
      "passengerName": "Bruno Carvalho Lima",
      "seat": "18C",
      "message": "Impressão simulada do cartão de embarque da reserva FB1002 concluída. Nenhuma impressora física foi acionada."
    },
    "reservation": { "...": "reserva identificada" },
    "printedAt": "2026-12-22T08:00:05.000Z",
    "printCount": 1
  }
}
```

- Sem check-in → `409 CHECK_IN_REQUIRED` (*“Realize o check-in antes de imprimir o cartão de embarque.”*).
- Reserva cancelada/inelegível → `409 RESERVATION_NOT_ELIGIBLE`.
- Atendimento já concluído → `409 ATTENDANCE_ALREADY_DONE` (reimpressões só valem durante o atendimento em aberto).
- `printCount` é a quantidade de vias registradas (1 na primeira impressão, 2 na primeira reimpressão…). `FB1001` e `FB1005` começam com 1 via no seed.

### `POST /api/reservations/:bookingCode/tags`

Emite as etiquetas das bagagens selecionadas. Corpo:

```json
{ "items": [{ "category": "LARGE", "quantity": 1 }] }
```

Resposta `201`:

```json
{
  "data": {
    "reservation": { "...": "reserva identificada atualizada (baggage.totalDispatched, hasIssuedTags, canDispatchMore, ...)" },
    "tags": [
      {
        "tagCode": "FB2198077",
        "category": "LARGE",
        "categoryLabel": "Bagagem grande",
        "sequence": 1,
        "status": "ISSUED",
        "issuedAt": "2026-12-22T08:00:00.000Z"
      }
    ]
  }
}
```

- Exige check-in: sem check-in → `409 CHECK_IN_REQUIRED`; atendimento já concluído → `409 ATTENDANCE_ALREADY_DONE`.
- Categoria não contratada → `409 BAGGAGE_NOT_CONTRACTED`.
- Categoria indisponível no totem → `409 BAGGAGE_UNAVAILABLE`.
- Quantidade acima do restante (inclui tudo já despachado) → `409 BAGGAGE_LIMIT_EXCEEDED`.
- Formato inválido (sem `items`, lista vazia, categoria desconhecida, quantidade fora de 1–10, duplicada ou não inteira) → `400 VALIDATION_ERROR`.
- Pode ser chamado mais de uma vez para despachar o restante das bagagens (ex.: `FB1004`).

### `GET /api/reservations/:bookingCode/tags`

Resposta `200`:

```json
{
  "data": {
    "bookingCode": "FB1002",
    "tags": [
      {
        "tagCode": "FB2198077",
        "category": "LARGE",
        "categoryLabel": "Bagagem grande",
        "sequence": 1,
        "status": "ISSUED",
        "issuedAt": "2026-12-22T08:00:00.000Z"
      }
    ],
    "printedAt": null,
    "printCount": 0
  }
}
```

Reservas sem etiquetas retornam `tags: []`, `printedAt: null` e `printCount: 0`.

### `POST /api/reservations/:bookingCode/tags/print`

Envia as etiquetas com status `ISSUED` para a impressora simulada e grava `TAGS_PRINTED`. Corpo vazio.

Resposta `200`:

```json
{
  "data": {
    "job": {
      "jobId": "PRT-261222-0481",
      "provider": "SIMULATED",
      "printedAt": "2026-12-22T08:01:00.000Z",
      "tagCodes": ["FB2198077"],
      "message": "Impressão simulada de 1 etiqueta da reserva FB1002 concluída. Nenhuma impressora física foi acionada."
    },
    "reservation": { "...": "reserva identificada" },
    "tags": ["... etiquetas emitidas ..."],
    "printedAt": "2026-12-22T08:01:00.000Z",
    "printCount": 1
  }
}
```

- Sem check-in → `409 CHECK_IN_REQUIRED`; sem etiquetas emitidas → `409 TAGS_NOT_ISSUED`; atendimento já concluído → `409 ATTENDANCE_ALREADY_DONE`.
- Chamadas seguintes (enquanto o atendimento estiver em aberto) são reimpressões: novo job, novo log e `printCount` incrementado.

### `GET /api/reservations/:bookingCode/history`

Resposta `200` (ordem cronológica):

```json
{
  "data": {
    "bookingCode": "FB1002",
    "events": [
      { "eventType": "CHECK_IN_COMPLETED", "description": "Check-in confirmado.", "createdAt": "2026-12-22T08:00:00.000Z" },
      { "eventType": "BOARDING_PASS_PRINTED", "description": "Cartão de embarque enviado para impressão simulada.", "createdAt": "2026-12-22T08:00:05.000Z" },
      { "eventType": "TAGS_ISSUED", "description": "1 etiqueta emitida: 1 bagagem grande.", "createdAt": "2026-12-22T08:00:10.000Z" },
      { "eventType": "TAGS_PRINTED", "description": "Etiquetas enviadas para impressão simulada (1 etiqueta).", "createdAt": "2026-12-22T08:01:00.000Z" }
    ]
  }
}
```

Apenas eventos públicos da própria reserva; `metadata_json` e ids internos não são incluídos.

### `POST /api/reservations/:bookingCode/attendance/complete`

Encerra o atendimento no totem. Exige check-in (`409 CHECK_IN_REQUIRED` caso contrário); não exige etiquetas, impressão do cartão ou impressão das etiquetas (reservas sem bagagem ou com item de balcão podem concluir). Só pode ser chamado **uma única vez** por reserva: uma segunda chamada retorna `409 ATTENDANCE_ALREADY_DONE`. Grava `ATTENDANCE_COMPLETED` com metadados internos `{ tagsIssued, tagsPrinted, boardingPassPrinted }`.

Resposta `200`:

```json
{ "data": { "bookingCode": "FB1002", "completedAt": "2026-12-22T08:02:00.000Z" } }
```

### Erros

Formato único: `{ "error": { "code": "...", "message": "..." } }`.

| HTTP | Código | Quando ocorre |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `POST /identification/qr` sem `payload`; formato inválido em `POST …/tags`. |
| 400 | `INVALID_QR_PAYLOAD` | QR demonstrativo malformado ou com mais de 512 caracteres. |
| 400 | `INVALID_BOOKING_CODE` | Localizador fora do padrão de 6 letras/números em qualquer rota `/reservations/:bookingCode…`. |
| 400 | `INVALID_JSON` | Corpo JSON inválido. |
| 404 | `RESERVATION_NOT_FOUND` | Nenhuma reserva fictícia para o QR ou código informado. |
| 404 | `NOT_FOUND` | Rota inexistente (inclui a antiga `GET /api/demo/reservations`). |
| 409 | `RESERVATION_NOT_ELIGIBLE` | Reserva cancelada/inelegível em check-in, cartão de embarque, etiquetas, impressão ou conclusão (com o motivo). |
| 409 | `CHECK_IN_ALREADY_DONE` | Novo check-in para reserva que já tem check-in. |
| 409 | `CHECK_IN_REQUIRED` | Impressão do cartão de embarque, emissão/impressão de etiquetas ou conclusão sem check-in. |
| 409 | `BAGGAGE_NOT_CONTRACTED` | Categoria não incluída na reserva. |
| 409 | `BAGGAGE_UNAVAILABLE` | Categoria incluída, mas indisponível no totem (balcão). |
| 409 | `BAGGAGE_LIMIT_EXCEEDED` | Quantidade acima do restante (inclui “todas as unidades já foram despachadas”). |
| 409 | `TAGS_NOT_ISSUED` | Impressão de etiquetas sem etiquetas emitidas. |
| 409 | `ATTENDANCE_ALREADY_DONE` | Qualquer operação (check-in, cartão, emissão/impressão de etiquetas ou nova conclusão) em reserva cujo atendimento já foi concluído. |
| 413 | `PAYLOAD_TOO_LARGE` | Corpo acima do limite de 16 KB. |
| 500 | `INTERNAL_ERROR` | Falha inesperada (sem vazar detalhes internos). |

## Testes

```powershell
npm.cmd test
```

**61 testes** em 4 arquivos (vitest + supertest), com bancos SQLite em memória isolados por teste:

- `api.test.ts` — saúde (`version: 0.7.0`, `stage: 7`, sabre/impressora `SIMULATED`), ausência de listagem pública (`404`), identificação por QR nos três formatos, código manual, normalização, reservas cancelada/inelegível, situação de bagagens de cada cenário do seed, validação de localizador, JSON malformado/rotas inexistentes, seed idempotente com 8 voos G3 partindo de `CGH` e 4 logs iniciais.
- `domain.test.ts` — parser/gerador de QR demonstrativo, elegibilidade, regras de bagagem (resumo, teto por categoria, indisponibilidade, normalização, descrição de quantidades), código de etiqueta `FB2` + 7 dígitos e formulário público (validação de nome/destino/bagagem, geradores de código/voo/poltrona e opções públicas).
- `flow.test.ts` — check-in (gravação, log, duplicidade, bloqueio), **cartão de embarque** (exigência de check-in e elegibilidade, job simulado, log `BOARDING_PASS_PRINTED`, contagem de vias do seed, reimpressão, sem emissão de etiquetas, validação de código/404), bagagens/etiquetas (exigência de check-in, emissão, atualização da reserva, limites, categoria não contratada, indisponível, atomicidade), impressão simulada das etiquetas (job, log, reimpressão, `TAGS_NOT_ISSUED`), histórico sem metadados internos, conclusão do atendimento (exigência de check-in, metadados internos incluindo `boardingPassPrinted`, evento público), erros 400/404/409 e privacidade.
- `form.test.ts` — opções do formulário (8 destinos, 3 bagagens com regras/valores oficiais de referência e excesso), criação de reserva com/sem bagagem, pequena (R$ 0), grande (R$ 175) e diferenciada (R$ 195) + excesso (R$ 275), validação (400) sem inserir registros, unicidade entre reservas, reserva criada percorrendo check-in → cartão → etiquetas → impressão → conclusão, **atendimento único** e **expiração automática** (purga de reserva vencida com filhos/passageiro/voo; seed preservado).

## Limites e princípios

- Integração Sabre e impressão (cartão de embarque e etiquetas) são **simuladas**; nenhuma credencial real, dado real de passageiro ou hardware é usado.
- Todas as regras de negócio (elegibilidade, check-in, cartão de embarque, bagagens, etiquetas, impressão, conclusão e atendimento único) são validadas no servidor; a interface nunca libera uma operação sem confirmação da API.
- Venda de bagagens, pagamentos, compra real de passagens e emissão de documentos reais estão fora do escopo do protótipo: o formulário público apenas cria reservas fictícias, sem cobrança.
- O `POST /api/reservations` é público (qualquer visitante pode criar sua reserva fictícia); não há autenticação nem listagem de reservas. Em produção, recomenda-se ao menos limitar abuso/volume conforme a plataforma de hospedagem.
- O logotipo da GOL em `frontend/public/images/` foi obtido no Wikimedia Commons (arquivo em domínio público; a marca pertence à GOL) e serve apenas como referência visual de um protótipo independente.
- CORS não é habilitado: o frontend fala com a API pelo proxy do Vite e a API escuta apenas em `127.0.0.1`.

## Etapas do plano

| Etapa | Escopo | Situação |
| --- | --- | --- |
| 1 | Backend Express/TS/SQLite, schema, seed e `SabreIntegration` simulada. | Concluída |
| 2 | Identificação (QR demonstrativo e código manual), consulta individual, privacidade e regra de elegibilidade. | Concluída |
| 3 | Check-in simulado (`CheckIns`, log `CHECK_IN_COMPLETED`, bloqueio de duplicidade). | Concluída |
| 4 | Regras/validação de bagagens (`BaggageServices`, limites fictícios, itens de balcão). | Concluída |
| 5 | Emissão de etiquetas (`BaggageTags`) e impressão simulada (`PrinterService`). | Concluída |
| 6 | Histórico público (`OperationLogs`), conclusão do atendimento e erros padronizados. | Concluída |
| 7 | Testes de todos os cenários, documentação e versão `0.7.0`. | Concluída |
| Incremento | Impressão/reimpressão simulada do cartão de embarque (`POST …/boarding-pass/print`, log `BOARDING_PASS_PRINTED`, seed com cartão impresso para `FB1001`/`FB1005`). | Concluído |
| Incremento | Formulário público de reserva (`GET /api/demo/reservation-options`, `POST /api/reservations`, catálogo fictício de destinos/tarifas, bagagem opcional). | Concluído |
| Incremento | Atendimento único por reserva (`attendance` no DTO, `409 ATTENDANCE_ALREADY_DONE`, bloqueio de reimpressões após a conclusão). | Concluído |
