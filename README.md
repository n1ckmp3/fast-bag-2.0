# FAST BAG 2.0 — Protótipo

Protótipo independente de um totem de autoatendimento para **check-in**, **impressão de cartão de embarque** e **despacho de bagagens**, inspirado no universo visual da aviação comercial brasileira e nas operações da GOL em **Congonhas (CGH)**.

> **Aviso:** este é um projeto de demonstração. **Não é um sistema oficial da GOL Linhas Aéreas.** Todos os passageiros, horários, datas, localizadores, poltronas, valores e etiquetas são fictícios e identificados como demonstração. O logotipo da GOL é usado apenas como referência visual do protótipo, obtido em fonte pública (ver [Identidade visual e créditos](#identidade-visual-e-créditos)), e a marca pertence aos seus titulares.

**Status atual:** **Etapa 7 de 7 concluída — v0.7.0**, com os incrementos de **cartão de embarque**, **formulário público de reserva (compra simulada)** e **atendimento único por reserva**. O protótipo cobre o atendimento completo no totem: **identificação (QR Code ou código da reserva) → check-in e impressão do cartão de embarque → pergunta de despacho de bagagens → regras de bagagem, etiquetas e impressão simulada → histórico, reimpressão do cartão ou das etiquetas (antes de concluir) e conclusão**. Na tela de identificação há um **QR Code real** que abre, no celular, uma página de **compra simulada** para a pessoa criar a própria reserva fictícia e usar o código gerado no totem. Tudo roda com backend Node/Express/TypeScript/SQLite, `SabreIntegration` e `PrinterService` simulados, e interface em **laranja, preto e branco** com os logotipos da GOL e uma fotografia licenciada de aeronave da companhia.

---

## Como funciona o fluxo

| Origem da identificação | Situação do check-in | O que acontece |
| --- | --- | --- |
| **QR Code** (só existe no cartão de embarque) | Check-in já feito | Segue **direto para a etapa de bagagens**, que pergunta se a pessoa precisa despachar. |
| **Código manual** (ou QR de uma reserva sem check-in) | Check-in pendente | Abre a confirmação **“Deseja realizar o check-in da sua reserva?”**. Ao confirmar, o check-in é gravado e o **cartão de embarque é impresso** (simulado); depois segue para a etapa de bagagens. |
| **Código manual** | Check-in já feito | Também segue direto para a etapa de bagagens. |
| Qualquer | Atendimento já concluído | Tela **“Atendimento já concluído”**: cada reserva pode ser atendida **uma única vez** pelo totem; o código não libera novo atendimento, cartão ou etiquetas (proteção contra fraude/reimpressão por terceiros). |
| Qualquer | Reserva cancelada ou inelegível | Tela de bloqueio com o motivo e orientação de atendimento pelo balcão. |

> **Atendimento único:** depois de clicar em **Concluir atendimento**, a reserva fica bloqueada para sempre no totem (inclusive pelo QR ou pelo código): a tela mostra **“Reserva de …” / “Atendimento já concluído”** e o backend recusa novas operações com `409 ATTENDANCE_ALREADY_DONE`. As reimpressões de cartão de embarque e etiquetas só ficam disponíveis **antes** de concluir.

**Reserva criada pelo próprio visitante (QR Code → formulário):** na tela de identificação, o bloco **“Teste com a sua reserva”** (dentro do cartão **“Sua reserva é privada”**) mostra um **QR Code real** que abre `/reservar` no celular. Essa página é uma **compra simulada** — fora do fluxo do totem — com:

- **nome completo** (texto livre, validado no cliente e no servidor; normalizado e exibido em maiúsculas no totem);
- **destino pré-selecionado** em uma lista fechada (8 destinos saindo de CGH, com tarifas fictícias; não é possível digitar);
- **bagagens com quantidade por categoria** (steppers 0 a 2, podendo combinar — ex.: 2 pequenas + 1 grande): **Bagagem pequena** (mala de bordo até 12 kg e 35 × 55 × 25 cm, **incluída** nas tarifas domésticas), **Bagagem grande** (mala despachada até 23 kg e 80 × 50 × 28 cm, **R$ 175,00** — 1ª bagagem nacional comprada com +48h) e **Bagagem diferenciada** (pranchas, equipamentos esportivos e instrumentos fora do padrão, até 23 kg e 292 cm A+B+C; **R$ 195,00** por volume em voo nacional) — cada uma com as **regras e valores oficiais de referência da GOL** descritos logo abaixo; deixar tudo em zero = sem bagagem despachada;
- **excesso de bagagem (23 a 32 kg)** opcional, **+ R$ 275,00** (regra oficial GOL: R$ 275,00 de 23–32 kg e R$ 350,00 de 33–45 kg), habilitado apenas com bagagem grande ou diferenciada;
- resumo com total fictício, aviso de compra simulada e botão **Finalizar compra simulada**.

Ao finalizar, o backend cria a reserva fictícia (código `FB` + 4 caracteres, voo `G3` único, poltrona, partida futura, 1 bagagem da categoria escolhida — ou nenhuma — e, se marcado, o excesso de bagagem) e a página de confirmação mostra o **código da reserva** (com botão **Copiar código**), a validade da reserva e o passo a passo para usá-lo no totem: **Iniciar → digitar o código em “Código da reserva” → Buscar**. A pessoa então faz check-in, imprime o cartão, despacha (ou não) a bagagem e conclui o atendimento — que só pode ser feito uma vez. A página tem também **Criar outra reserva** e estados de carregamento/erro com **Tentar novamente**.

> **Expiração automática:** reservas criadas pelo formulário recebem `expires_at` (padrão **120 minutos**, configurável por `DEMO_RESERVATION_TTL_MINUTES`) e são **removidas automaticamente** (reserva, bagagens, etiquetas, check-in, logs, passageiro e voo) na primeira requisição à API após o prazo — assim o sistema não acumula reservas. As 8 reservas do seed nunca expiram; após expirar, o código deixa de existir (`404`).

Na **etapa de bagagens**:

- se há bagagem disponível no totem, a tela pergunta **“Precisa despachar bagagem?”** — **Sim, quero despachar** abre a seleção de quantidades; **Não, concluir sem despachar** vai direto para a conclusão;
- sem bagagem contratada ou com item apenas de balcão, a tela já mostra a orientação correspondente e o botão **Concluir atendimento**;
- ao emitir etiquetas, a tela mostra os cartões demonstrativos com botão **Imprimir etiquetas / Reimprimir etiquetas**, **Adicionar mais bagagens** (quando ainda há saldo) e **Concluir atendimento**.

Na **conclusão**, além do resumo e do histórico (mais recentes primeiro), há o painel **“Problema na impressão?”** para **reimprimir o cartão de embarque** e/ou **reimprimir as etiquetas** (quando emitidas) — disponível **somente antes de concluir o atendimento**. Depois de concluído, o painel desaparece, para que outra pessoa não consiga reimprimir documentos de quem já encerrou.

---

## O que foi entregue (Etapas 1–7 + cartão de embarque)

### Backend (`backend/`)

- **Stack:** Node.js 24+ (módulo nativo `node:sqlite`), Express 5, TypeScript estrito, `tsx` para desenvolvimento, `vitest + supertest` para testes. Sem ORM e sem dependência binária externa.
- **Banco:** `Passengers`, `Flights`, `Reservations`, `CheckIns`, `BaggageServices`, `BaggageTags` e `OperationLogs`. Seed idempotente com **8 reservas fictícias** (`FB1001`–`FB1008`), todas com voos de prefixo **G3** partindo de **Congonhas (CGH)** para destinos reais da GOL (SDU, SSA, CNF, POA, REC, FLN, BSB e GIG). Datas sempre relativas ao dia atual (fuso `America/Sao_Paulo`).
- **Integração simulada:** `SimulatedSabreIntegration` lê apenas o SQLite de demonstração. `SimulatedPrinterService` gera jobs fictícios `PRT-YYMMDD-NNNN` (atraso de 150 ms) para **cartão de embarque** e **etiquetas**, sem acionar hardware. Ambos expõem `provider: "SIMULATED"` no `/api/health`. Sem credenciais reais, sem automação de tela do Sabre.
- **Check-in:** `POST /api/reservations/:bookingCode/check-in` grava em `CheckIns` e registra `CHECK_IN_COMPLETED` em `OperationLogs`, em transação. Apenas reservas `CONFIRMED`; check-in repetido retorna `409 CHECK_IN_ALREADY_DONE`.
- **Cartão de embarque:** `POST /api/reservations/:bookingCode/boarding-pass/print` exige reserva elegível e check-in realizado; chama o `SimulatedPrinterService` (mensagem *“Impressão simulada do cartão de embarque da reserva FB1002 concluída. Nenhuma impressora física foi acionada.”*) e registra `BOARDING_PASS_PRINTED` em `OperationLogs`. Pode ser chamado de novo para reimpressão (cada chamada = 1 job e 1 via registrada). No seed, `FB1001` e `FB1005` já têm check-in e cartão impresso (1 via cada).
- **Regras de bagagem (fictícias):** `baggageRules.ts` define categorias, limites por reserva, descrições e mensagens:
  - `SMALL` — Bagagem pequena · “Mochila ou mala de mão para despacho · até 10 kg” · máximo **1**;
  - `LARGE` — Bagagem grande · “Mala de porão · até 23 kg” · máximo **2**;
  - `SPECIAL` — Bagagem especial · “Equipamento esportivo, instrumento ou item especial · até 32 kg” · máximo **1**.
  - O totem só despacha o que já está contratado e disponível. Não há venda de bagagem adicional. Itens indisponíveis no totem são sinalizados com *“Disponível apenas no balcão de atendimento.”*. Valores por unidade são fictícios e já pagos.
- **Etiquetas e impressão simulada:** `POST /api/reservations/:bookingCode/tags` valida a seleção `{ items: [{ category, quantity }] }` e emite etiquetas `FB2` + 7 dígitos em transação, registrando `TAGS_ISSUED`. `GET …/tags` devolve as etiquetas emitidas, a última impressão e a contagem de vias. `POST …/tags/print` chama o `SimulatedPrinterService` e registra `TAGS_PRINTED`; a reimpressão é permitida. Sem etiquetas emitidas, a impressão retorna `409 TAGS_NOT_ISSUED`.
- **Histórico e conclusão:** `GET /api/reservations/:bookingCode/history` devolve apenas eventos públicos `{ eventType, description, createdAt }` da própria reserva (sem metadados internos), em ordem cronológica. `POST …/attendance/complete` exige check-in, grava `ATTENDANCE_COMPLETED` (metadados internos incluem `tagsIssued`, `tagsPrinted` e `boardingPassPrinted`) e retorna `{ bookingCode, completedAt }`. Cada reserva só pode concluir **uma vez**.
- **Atendimento único por reserva:** o DTO público inclui `attendance: { status: 'COMPLETED' | 'NOT_COMPLETED', completedAt }`. Depois de concluído, `check-in`, `boarding-pass/print`, `tags`, `tags/print` e `attendance/complete` retornam `409 ATTENDANCE_ALREADY_DONE` (*“O atendimento desta reserva já foi concluído e não pode ser realizado novamente pelo totem.”*), sem gravar novos logs/vias. `GET /api/reservations/:code` e o histórico continuam respondendo para a interface exibir o bloqueio; a API mantém as leituras, mas nenhuma nova operação é aceita.
- **Formulário público de reserva (compra simulada):** `GET /api/demo/reservation-options` devolve origem (CGH), os 8 destinos pré-selecionados com tarifas fictícias, as 3 opções de bagagem (`baggageOptions`: SMALL incluída/R$ 0, LARGE R$ 175,00, SPECIAL/diferenciada R$ 195,00, cada uma com `maxQuantity: 2`), o excesso de bagagem (R$ 275,00) e as regras de referência da GOL. `POST /api/reservations` valida nome, destino da lista, `baggageItems` (array com 0 a 3 categorias, cada uma com quantidade inteira de 1 a 2, sem repetir categoria — ex.: `[{category:'SMALL',quantity:2},{category:'LARGE',quantity:1}]`) e `excessBaggage` (só com grande/diferenciada), cria passageiro, voo `G3` único, reserva `CONFIRMED` (código `FB` + 4 caracteres), poltrona, linhas de bagagem por categoria e `expires_at`, e retorna a reserva criada, o resumo de valores fictícios, o payload de QR demonstrativo e `expiresAt`. Nada é cobrado e nenhum dado real é usado. Reservas criadas pelo formulário expiram (padrão 120 min, `DEMO_RESERVATION_TTL_MINUTES`) e são limpas automaticamente a cada requisição à API.
- **Valores de bagagem (referência GOL, voos nacionais):** mala pequena de bordo até 12 kg incluída nas tarifas domésticas; 1ª bagagem despachada até 23 kg a partir de R$ 175,00 (+48h); bagagem diferenciada R$ 195,00 por volume; excesso 23–32 kg R$ 275,00 (33–45 kg R$ 350,00). O seed foi alinhado a esses valores (SMALL R$ 0, LARGE R$ 175,00, SPECIAL R$ 195,00). Limites por categoria no totem/formulário: até 2 pequenas, 2 grandes e 2 diferenciadas por reserva (combináveis; o totem emite etiquetas para cada unidade escolhida).
- **Privacidade:** **não existe rota de listagem de reservas** — `GET /api/demo/reservations` retorna `404 NOT_FOUND`. A resposta nunca inclui identificadores internos (`internalId`, `passengerId`, `flightId`). O totem só conhece a reserva que o próprio passageiro identifica; o formulário só cria reservas, sem expor as existentes.
- **Erros padronizados:** `{ "error": { "code", "message" } }`, com códigos distintos para validação, elegibilidade, check-in, regras de bagagem, impressão e atendimento único.
- **61 testes automatizados** em 4 arquivos (`api.test.ts`, `domain.test.ts`, `flow.test.ts`, `form.test.ts`) cobrindo rotas, privacidade, regras de domínio, fluxo completo, impressão/reimpressão do cartão e das etiquetas, criação de reservas pelo formulário (pequena/grande/diferenciada, excesso, valores oficiais), validação, unicidade, bloqueio de atendimento único, expiração/limpeza automática de reservas e atomicidade das transações.

### Frontend (`frontend/`)

- **Stack:** React + TypeScript + Vite + Tailwind CSS v4 + Lucide React + `qrcode.react` (QR Codes reais); fonte Manrope e JetBrains Mono locais. Proxy `/api` no Vite para `http://127.0.0.1:3001`. A rota `/reservar` renderiza a página pública do formulário; as demais rotas renderizam o totem.
- **Fluxo em 4 etapas com trilha de progresso (`FlowIndicator`):**
  1. **Início** — chamada em destaque, CTA **Iniciar**, dica *“Já tem cartão de embarque? Use o QR Code para ir direto ao despacho de bagagem.”*, quatro cartões de etapa e painel com fotografia real de aeronave da GOL + etiqueta ilustrativa.
  2. **Identificação do passageiro** — cartão de embarque demonstrativo com QR Code ilustrativo (não escaneável), botão **Simular leitura do QR Code** e campo de código manual com normalização/validação; painel **Sua reserva é privada** com o bloco **Teste com a sua reserva**: um **QR Code real** (escaneável pelo celular) que abre `/reservar`, com link **Abrir formulário** equivalente.
  3. **Check-in e cartão de embarque** (`CheckInScreen`) — para reservas sem check-in: título **“Deseja realizar o check-in da sua reserva?”**, cartão de embarque demonstrativo laranja para revisão, botão **Sim, fazer check-in e imprimir** (grava o check-in e envia o cartão para a impressão simulada, mostrando job, horário e vias) e **Não, voltar à identificação**. Falhas de rede em cada chamada mostram aviso com **Tentar novamente**; se a impressão falhar, o check-in permanece confirmado e o cartão pode ser reimpresso ali ou na conclusão.
  4. **Bagagens** (`BaggageScreen`) — três fases:
     - *Pergunta*: **“Precisa despachar bagagem?”** com a lista das bagagens incluídas (quantidade, disponibilidade e valor fictício) e os botões **Sim, quero despachar** / **Não, concluir sem despachar**;
     - *Seleção*: steppers por categoria disponível respeitando o limite restante, itens indisponíveis como **“Somente no balcão”**, **Selecionar tudo**, resumo com valor fictício já pago, **Emitir N etiquetas** e atalhos contextuais (**Concluir sem despachar**, **Voltar às etiquetas** ao adicionar mais);
     - *Etiquetas*: cartões demonstrativos (`BaggageTagCard`) com código `FB2…`, trecho, categoria, passageiro, voo e código de barras ilustrativo; **Imprimir etiquetas / Reimprimir etiquetas**, **Adicionar mais bagagens** (se houver saldo) e **Concluir atendimento**.
     - Reservas sem bagagem ou com item apenas de balcão seguem direto para a orientação correspondente e a conclusão.
  5. **Conclusão** (`CompletionScreen`) — resumo (check-in, cartão de embarque, bagagens/etiquetas), histórico `OperationLogs` **mais recentes primeiro** em área com rolagem própria (eventos antigos acessíveis por rolagem/teclado), painel **“Problema na impressão?”** com **Reimprimir cartão de embarque** e **Reimprimir etiquetas**, botão **Concluir atendimento** e estado final **Atendimento concluído!** com **Iniciar novo atendimento** / **Voltar ao início**. As reimpressões só ficam disponíveis **antes de concluir**: no estado **Atendimento concluído!** o painel é removido (o histórico permanece, mais recentes primeiro) e aparece a nota de que reimpressões só valem antes de concluir. Ao revisitar uma reserva já concluída (QR ou código), a tela **Atendimento já concluído** (`AttendedReservationScreen`) bloqueia qualquer novo atendimento e não oferece reimpressões. Reserva bloqueada (`ReservationScreen`) exibe o cartão com selo vermelho, o motivo e **Identificar outra reserva**.
- **Página pública de reserva (`/reservar`, `ReservationFormPage`)** — página mobile-first (fora do totem) com cabeçalho/rodapé da marca, formulário em etapas (nome, destino em lista fechada, bagagem opcional com radio cards), resumo com total fictício, validação acessível com foco no primeiro campo inválido, estados de carregamento/erro e retry, e confirmação com código da reserva, botão **Copiar código**, passo a passo no totem e resumo da reserva.
- **Estados e acessibilidade:** carregamento, erro com **Tentar novamente** (inclusive falhas de rede em identificação, formulário, check-in, impressão do cartão, emissão e impressão das etiquetas), validação, foco no título ao trocar de tela, `aria-live` para avisos, `aria-current="step"` na trilha, região de histórico focável para rolagem por teclado, QR Code com rótulo acessível, foco visível em todos os controles e contraste AA.
- **Sem venda de bagagens, sem cobrança e sem impressão física.** A leitura de QR é simulada pela API (sem câmera).

### Remodelagem visual e marca

- Paleta: laranja GOL `#FF7020`, preto `#0F100D`, branco e cinza-claro `#F4F4F1`.
- Cabeçalho laranja fixo com faixa de listras diagonais, logotipo da GOL em placa branca, marca **FAST BAG 2.0**, selo **MODO DEMONSTRAÇÃO** e relógio.
- Rodapé preto com o aviso legal **“Protótipo independente. Não é um sistema oficial da GOL Linhas Aéreas.”** e o indicador **ETAPA 7 DE 7 · v0.7.0**.
- Logotipos da GOL no cabeçalho, na tela inicial, no cartão de embarque, nas etiquetas e no rodapé.
- Resolução de referência `1920×1080`: todas as telas do fluxo cabem na viewport com o rodapé visível (inclusive a conclusão com o painel de reimpressão e o aviso de job). Em larguras menores o layout se reorganiza em coluna única com rolagem vertical natural, sem rolagem horizontal.

### Confidencialidade

- O totem **não exibe lista de reservas** de outros passageiros e a API **não expõe rota de listagem**.
- A consulta devolve apenas a reserva identificada pelo QR Code demonstrativo ou pelo código digitado.
- Os códigos de teste (`FB1001`–`FB1008`) ficam documentados apenas aqui e em [`backend/README.md`](backend/README.md), nunca na interface.
- Mensagens de erro não revelam dados de terceiros: um código inexistente retorna apenas “Nenhuma reserva fictícia foi encontrada para o código informado.”.

### O que NÃO é real (propositalmente)

- Integração com Sabre ou qualquer sistema corporativo da GOL.
- Leitura de QR Code por câmera: o botão **Simular leitura do QR Code** envia um payload demonstrativo fixo à API.
- Impressão física de cartão de embarque ou etiquetas: o `PrinterService` é simulado e não acessa hardware nem spooler.
- Pagamento, compra real de passagem, venda de bagagens, emissão de cartão de embarque real ou etiquetas IATA reais. O formulário `/reservar` é uma **compra simulada**: apenas cria uma reserva fictícia no SQLite de demonstração, sem cobrança e sem emissão de passagem.
- Reservas, passageiros, horários, poltronas, tarifas, valores e códigos de etiqueta são inventados.

---

## Estrutura do projeto

```text
fast-bag-2.0/
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── images/
│   │       ├── gol-logo.svg                # logotipo GOL (versão colorida, Wikimedia Commons)
│   │       ├── gol-logo-branco.svg         # versão negativa do mesmo logotipo
│   │       └── gol-winglet.jpg             # foto de aeronave GOL (domínio público)
│   ├── src/
│   │   ├── components/
│   │   │   ├── brand/
│   │   │   │   ├── Brand.tsx               # símbolo próprio e assinatura FAST BAG 2.0
│   │   │   │   └── GolLogo.tsx             # logotipo GOL (variantes colorida/branca)
│   │   │   ├── form/
│   │   │   │   └── ReservationFormPage.tsx # página pública /reservar — compra simulada
│   │   │   └── kiosk/
│   │   │       ├── AttendedReservationScreen.tsx # reserva já atendida (bloqueio de reuso)
│   │   │       ├── BaggageScreen.tsx       # fase 3 — pergunta, seleção, etiquetas e impressão
│   │   │       ├── BaggageTagCard.tsx      # cartão de etiqueta demonstrativa emitida
│   │   │       ├── BaggageTagPreview.tsx   # painel da tela inicial com foto GOL + etiqueta ilustrativa
│   │   │       ├── CheckInScreen.tsx       # fase 2 — confirmação do check-in e cartão de embarque
│   │   │       ├── CompletionScreen.tsx    # fase 4 — resumo, histórico, reimpressão e conclusão
│   │   │       ├── DemoBarcode.tsx         # código de barras ilustrativo
│   │   │       ├── DemoQrCode.tsx          # QR Code ilustrativo (não escaneável)
│   │   │       ├── ErrorNotice.tsx         # aviso de erro acessível com "Tentar novamente"
│   │   │       ├── FlowIndicator.tsx       # trilha das 4 etapas do atendimento
│   │   │       ├── HomeScreen.tsx          # tela 1 — início
│   │   │       ├── IdentificationScreen.tsx# tela 2 — identificação (QR/código) + QR real do formulário
│   │   │       ├── KioskFooter.tsx         # aviso legal e versão
│   │   │       ├── KioskHeader.tsx         # marca, modo demonstração e relógio
│   │   │       ├── KioskShell.tsx          # moldura, cabeçalho, conteúdo e rodapé
│   │   │       └── ReservationScreen.tsx   # reserva bloqueada (cancelada/inelegível)
│   │   ├── hooks/
│   │   │   └── useClock.ts
│   │   ├── lib/
│   │   │   ├── api.ts                      # cliente HTTP tipado + ApiError
│   │   │   ├── cn.ts
│   │   │   ├── currency.ts                 # formatação BRL dos valores fictícios
│   │   │   ├── datetime.ts                 # datas/horas do kiosk e dos voos
│   │   │   ├── demoQr.ts                   # payload do QR demo e validação do código manual
│   │   │   ├── formUrl.ts                  # URL pública do formulário (/reservar) usada no QR
│   │   │   └── reveal.ts
│   │   ├── types/
│   │   │   └── api.ts                      # contratos da API
│   │   ├── App.tsx                         # máquina de estados das telas
│   │   ├── index.css                       # tokens, utilitários, etiqueta e rolagem do histórico
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts                      # proxy /api → 127.0.0.1:3001
├── backend/
│   ├── src/                                # API Express + domínio + SQLite (ver backend/README.md)
│   ├── tests/                              # vitest + supertest (api, domain, flow, form)
│   ├── data/                               # SQLite gerado em runtime (ignorado no git)
│   ├── package.json
│   └── tsconfig.json
├── .gitignore
├── package.json                            # atalhos full-stack na raiz
└── README.md
```

---

## Como rodar

Pré-requisitos: **Node.js 24+** (necessário para o módulo nativo `node:sqlite`) e npm.

Instalação única, a partir da raiz `fast-bag-2.0/`:

```powershell
npm install
npm --prefix backend install
npm --prefix frontend install
```

Depois, ainda na raiz:

```powershell
npm run dev
```

Isso inicia, via `concurrently`:

- **API** em `http://127.0.0.1:3001` (`tsx watch`), que cria e popula o SQLite na primeira execução;
- **Frontend** em `http://localhost:5173` (Vite), com proxy de `/api` para a API.

Abra `http://localhost:5173`. O log da API confirma `Etapa 7`, `SabreIntegration: SIMULATED` e `PrinterService: SIMULATED`.

> **Dica no Windows/PowerShell:** se aparecer erro de política de execução para `npm.ps1`, use `npm.cmd` no lugar de `npm` (ex.: `npm.cmd install`, `npm.cmd run dev`).

> **Banco já existente:** o seed é idempotente e não sobrescreve um SQLite antigo. Se você já rodou uma versão anterior do protótipo, pare o servidor e rode `npm.cmd run db:reset` uma vez para recriar o banco com o seed atual (check-ins + cartões impressos de `FB1001`/`FB1005`, Diego com 2 bagagens grandes e Helena com item de balcão).

### Publicação na nuvem (Vercel)

**No ar:** https://fast-bag-2-0.vercel.app (projeto `fast-bag-2-0` na conta `nick-cc66`). O mesmo domínio serve o totem, o formulário `/reservar` e a API `/api` — o QR Code da tela de identificação aponta automaticamente para `https://fast-bag-2-0.vercel.app/reservar`.

O deploy usa **Vercel Services** (`vercel.json`): o serviço `frontend` (Vite, `frontend/`) recebe todas as rotas exceto `/api/*` (com fallback de `/reservar` para `index.html`) e o serviço `backend` (framework Express, entrypoint `backend/src/index.ts`, export default do app) recebe `/api/*` no mesmo domínio, sem CORS. O `build` do backend compila com `tsc` e o script `backend/scripts/build-vercel.cjs` substitui `backend/dist/index.js` por um bundle CJS autocontido (Express incluído), então a função não depende de `node_modules` externos.

```powershell
npx.cmd vercel@latest deploy --prod --yes --project fast-bag-2-0   # republicar (precisa estar logado)
npm.cmd --prefix backend run build                                  # recria dist/ (inclui o bundle Vercel)
```

Observação importante da Vercel (serverless): o SQLite de demonstração fica em `/tmp/fast-bag.sqlite` (único diretório gravável), é recriado com o seed quando a instância "esfria" e não é compartilhado entre instâncias. Em uso normal de demonstração (pouco tráfego) as reservas criadas pelo formulário persistem no totem enquanto a mesma instância atende as requisições; se a instância reciclar entre criar e usar o código no totem, a reserva criada pode não ser encontrada. Para persistência garantida entre reinícios/instâncias, use o `render.yaml` (Render, plano free, servidor único + disco) ou um banco gerenciado. O backend também continua servindo o build estático localmente em produção (`npm run build && npm start`, porta 3001), útil para túnel local (`cloudflared tunnel --url http://127.0.0.1:3001`).

### Scripts da raiz

| Script | O que faz |
| --- | --- |
| `npm run dev` | Sobe API (`3001`) e frontend (`5173`) juntos. |
| `npm run dev:api` | Sobe apenas a API. |
| `npm run dev:web` | Sobe apenas o frontend (a API precisa estar rodando para o atendimento). |
| `npm run build` | Compila o backend (`tsc` → `backend/dist`) e o frontend (`tsc --noEmit && vite build` → `frontend/dist`). |
| `npm run start` | Roda o backend compilado (`backend/dist`) servindo a API + `frontend/dist` (produção). |
| `npm run preview` | Serve o build do frontend na porta `4173` (o proxy `/api` continua ativo). |
| `npm run typecheck` | Verifica tipos do backend e do frontend. |
| `npm test` | Executa os testes do backend (vitest). |
| `npm run db:reset` | Recria o SQLite com schema + seed atualizados. |

Rodando separadamente (útil para depurar):

```powershell
# terminal 1
cd backend
npm run dev

# terminal 2
cd frontend
npm run dev
```

Se precisar servir o frontend em `127.0.0.1` em vez de `localhost`, use `npm run dev -- --host 127.0.0.1` em `frontend/` — o proxy para a API continua funcionando.

### Diagrama do fluxo

```text
Home ─INICIAR─▶ Identificação
                   │
                   ├─ QR Code (cartão de embarque) ───────────────┐
                   │                                              │
                   ├─ código manual + reserva bloqueada ─▶ Reserva bloqueada (balcão)
                   │                                              │
                   ├─ código manual + sem check-in ─▶ Check-in ───┤
                   │      "Deseja realizar o check-in?"           │
                   │       Sim ─▶ grava check-in + imprime        │
                   │              cartão de embarque (simulado)    │
                   │       Não ─▶ Identificação                   │
                   │                                              ▼
                   └───────────────────────────────────▶ Bagagens (check-in feito)
                                                          "Precisa despachar bagagem?"
                                                              ├─ Não ───────────────┐
                                                              └─ Sim ─▶ seleção ─▶ etiquetas ─▶ imprimir
                                                                                       │            │
                                                          sem bagagem / só balcão ─────┴────────────┤
                                                                                                   ▼
                                                                                        Conclusão
                                                                     resumo + histórico + reimprimir cartão/etiquetas
                                                                     "Concluir atendimento" ─▶ Atendimento concluído
```

---

## Roteiro de teste (demonstração)

> O roteiro usa os códigos de teste apenas nesta documentação. A interface do totem **não** lista reservas.

1. **Tela inicial:** confirme cabeçalho laranja com o logotipo da GOL, marca **FAST BAG 2.0 — PROTÓTIPO**, selo **MODO DEMONSTRAÇÃO**, relógio, chamada, botão **INICIAR**, dica do QR Code, os quatro cartões de etapa, painel com a foto da aeronave GOL e rodapé **ETAPA 7 DE 7 · v0.7.0**.
2. **Fluxo com QR Code — Ana (`FB1001`, check-in já feito, cartão já impresso no seed):**
   - **INICIAR** → **Simular leitura do QR Code** → vai **direto para a etapa de bagagens** (sem passar pela confirmação de check-in), mostrando **“Precisa despachar bagagem, Ana?”**;
   - **Não, concluir sem despachar** → **Conclusão** com o resumo (`Cartão de embarque` **Impresso (1 via)**, **Não despachadas neste atendimento**) e o painel **Problema na impressão?** com **Reimprimir cartão de embarque** (sem botão de etiquetas);
   - **Reimprimir cartão de embarque** → mensagem *“Impressão simulada do cartão de embarque da reserva FB1001 concluída. Nenhuma impressora física foi acionada.”* e job `PRT-…`; o histórico ganha novo `BOARDING_PASS_PRINTED` e o resumo passa a **Impresso (2 vias)**;
   - **Voltar às bagagens** → **Sim, quero despachar** → selecione 1 **Bagagem grande** → **Emitir 1 etiqueta** → **Imprimir etiquetas** → **Concluir atendimento** → **Concluir atendimento** → **Atendimento concluído!**.
3. **Criar a própria reserva pelo QR Code (compra simulada):** na **Identificação do passageiro**, no cartão **Sua reserva é privada**, aponte a câmera do celular para o **QR Code real** (ou abra `http://localhost:5173/reservar`; no site publicado, o QR aponta para o domínio público):
   - toque em **Finalizar compra simulada** sem preencher → validações em **Nome completo** e **Destino**, com foco no nome;
   - preencha o nome, escolha um destino na **lista fechada** (não é possível digitar; ex.: `Rio de Janeiro (GIG) — R$ 299,00`) e escolha **Não incluir bagagem** ou **Incluir 1 bagagem grande** (o total fictício muda de R$ 299,00 para R$ 394,00);
   - **Finalizar compra simulada** → tela **Reserva criada, …!** com o **código** `FB` + 4 caracteres, botão **Copiar código**, passo a passo e resumo; **Criar outra reserva** limpa o formulário;
   - no totem, **Iniciar** → digite o código → **Buscar** → tela **“Deseja realizar o check-in da sua reserva?”**; conclua check-in + cartão → pergunta de bagagem (se incluiu, despache a bagagem grande) → etiquetas/impressão → conclusão;
   - depois de concluir, digite o mesmo código → tela **“Atendimento já concluído”** (a reserva não pode ser atendida novamente; a API responde `409 ATTENDANCE_ALREADY_DONE`).
4. **Fluxo manual sem check-in — Bruno (`FB1002`, 1 bagagem grande paga):**
   - **INICIAR** → digite `fb1002` → **Buscar** → tela **“Deseja realizar o check-in da sua reserva?”** com o cartão de embarque demonstrativo;
   - **Sim, fazer check-in e imprimir** → check-in gravado (`CheckIns` + `CHECK_IN_COMPLETED`) e cartão enviado para a impressão simulada (`BOARDING_PASS_PRINTED`), com job e *1 via simulada*;
   - **Continuar para bagagens** → **“Precisa despachar bagagem, Bruno?”** → **Sim, quero despachar** → `+` em Bagagem grande → **Emitir 1 etiqueta** → **Imprimir etiquetas**;
   - **Concluir atendimento** → **Conclusão**: `Cartão de embarque` **Impresso (1 via)**, `Bagagens e etiquetas` **1 de 1 etiqueta emitida** · *Impressão simulada realizada (1 via)*, histórico mais recentes primeiro e painel **Problema na impressão?** com **Reimprimir cartão de embarque** e **Reimprimir etiquetas**;
   - teste as duas reimpressões (cada uma gera novo job e nova via) e conclua: estado **Atendimento concluído!** com os cartões de resumo (`Cartão de embarque · Impresso · 2 vias registradas`; `Bagagens e etiquetas · 1 de 1 · 2 vias impressas`) e **sem o painel “Problema na impressão?”** — as reimpressões só ficam disponíveis antes de concluir;
   - **Iniciar novo atendimento** → digite `FB1002` novamente → tela **Atendimento já concluído** (**Reserva de Bruno.**), sem botões de reimpressão ou de atendimento; a API recusa `check-in`, `boarding-pass/print`, `tags`, `tags/print` e `attendance/complete` com `409 ATTENDANCE_ALREADY_DONE` e nenhum novo log é gravado.
5. **Limite por categoria e “Adicionar mais bagagens” — Diego (`FB1004` · 1 pequena + 2 grandes):**
   - código manual `FB1004` → confirmação de check-in → **Sim, fazer check-in e imprimir** → **Continuar para bagagens** → **“Precisa despachar bagagem?”** (mostra 3 bagagens disponíveis) → **Sim**;
   - o `+` de Bagagem grande para em `2`; selecione `1` e **Emitir 1 etiqueta** → em **Etiquetas prontas**, **Adicionar mais bagagens** reabre a seleção mostrando “1 unidade já despachada · Restam 1 de 2”; **Voltar às etiquetas** cancela a adição; ao voltar e clicar em **Selecionar tudo** → **Emitir 2 etiquetas** → total de **3 etiquetas**, sem o botão de adicionar mais;
   - **Imprimir etiquetas** (3 etiquetas) → **Concluir atendimento** → resumo `3 de 3 etiquetas emitidas` / `Impresso (1 via)` / `Impressão simulada realizada (1 via)`.
6. **Código manual com check-in já feito — Elisa (`FB1005` · 1 bagagem especial):**
   - `FB1005` → vai direto para bagagens; a lista mostra **Bagagem especial** com *“Equipamento esportivo, instrumento ou item especial · até 32 kg”* e `R$ 135,00`; o resumo da conclusão já mostra o cartão do seed como **Impresso (1 via)**.
7. **Bagagem somente no balcão — Helena (`FB1008` · 1 pequena indisponível no totem):**
   - `FB1008` → confirmação de check-in → **Sim, fazer check-in e imprimir** → **Continuar para bagagens** → a tela já mostra **Bagagem no balcão, Helena.**, selo **Somente no balcão**, *“Disponível apenas no balcão de atendimento.”* e **Concluir atendimento** (sem pergunta de despacho e sem botão de emitir);
   - na **Conclusão**: **Entrega no balcão de atendimento**, aviso de balcão no resumo e apenas **Reimprimir cartão de embarque** no painel de reimpressão.
8. **Sem bagagem contratada — Carla (`FB1003`):**
   - `FB1003` → confirmação de check-in → **Sim, fazer check-in e imprimir** → **Continuar para bagagens** → **Nenhuma bagagem contratada, Carla.** → **Concluir atendimento** → resumo **Sem bagagens contratadas** e **Nada para despachar no totem**, sem botão de etiquetas.
9. **Bloqueios:** digite `FB1006` (Felipe, **Cancelada**) ou `FB1007` (Gabriela, **Inelegível**) → cartão com selo vermelho, motivo e CTA **Identificar outra reserva**, sem botão de check-in. A API também recusa `check-in`, `tags`, `boarding-pass/print` e `attendance/complete` com `409 RESERVATION_NOT_ELIGIBLE`.
10. **Validação e código inexistente:** digite `abc` → *“O código deve ter 6 letras ou números”*; digite `FB9999` → *“Nenhuma reserva fictícia foi encontrada para o código informado.”* (HTTP 404).
11. **Privacidade na API:** `GET http://127.0.0.1:3001/api/demo/reservations` → deve responder `404` com `NOT_FOUND`.
12. **Falha de rede e nova tentativa:** com o totem ou o formulário abertos, desligue a API e execute a ação (identificar, criar reserva no formulário, confirmar check-in, imprimir cartão, emitir etiquetas, imprimir etiquetas, reimprimir, concluir) → aparece um aviso de erro com **Tentar novamente**; religue a API e clique em **Tentar novamente**. Se a falha for só na impressão do cartão, o check-in permanece confirmado e o botão tenta apenas a impressão; nada é duplicado e os dados do formulário são preservados.
13. **Atalhos de API** (opcional, PowerShell):

```powershell
Invoke-RestMethod http://127.0.0.1:3001/api/health
Invoke-RestMethod http://127.0.0.1:3001/api/demo/reservation-options
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/reservations `
  -ContentType 'application/json' -Body '{"passengerName":"Maria Silva","destinationCode":"GIG","includeBaggage":true}'
Invoke-RestMethod http://127.0.0.1:3001/api/reservations/FB1002
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/reservations/FB1002/check-in
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/reservations/FB1002/boarding-pass/print
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/reservations/FB1002/tags `
  -ContentType 'application/json' -Body '{"items":[{"category":"LARGE","quantity":1}]}'
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/reservations/FB1002/tags/print
Invoke-RestMethod http://127.0.0.1:3001/api/reservations/FB1002/history
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/reservations/FB1002/attendance/complete
```

Depois de testar pela API, rode `npm.cmd run db:reset` (com o servidor parado) para restaurar o seed original.

### Reservas fictícias (resumo)

Todas partem de **CGH — São Paulo (Congonhas)**:

| Código | Passageiro | Voo | Rota | Poltrona | Status | Cenário no seed |
| --- | --- | --- | --- | --- | --- | --- |
| `FB1001` | Ana Beatriz Souza | G3 1032 | CGH → SDU | 12A | Confirmada | Check-in realizado · cartão já impresso · 1 bagagem grande paga |
| `FB1002` | Bruno Carvalho Lima | G3 1632 | CGH → SSA | 18C | Confirmada | Sem check-in · 1 bagagem grande paga |
| `FB1003` | Carla Mendes Oliveira | G3 1312 | CGH → CNF | 22F | Confirmada | Sem bagagem contratada |
| `FB1004` | Diego Fernandes Rocha | G3 1280 | CGH → POA | 8A | Confirmada | 1 bagagem pequena + 2 grandes pagas (limite por categoria) |
| `FB1005` | Elisa Martins Pereira | G3 1614 | CGH → REC | 3A | Confirmada | Check-in realizado · cartão já impresso · 1 bagagem especial paga |
| `FB1006` | Felipe Augusto Nunes | G3 1254 | CGH → FLN | — | **Cancelada** | Reserva cancelada (bloqueada) |
| `FB1007` | Gabriela Santana Ribeiro | G3 1402 | CGH → BSB | — | **Inelegível** | Reserva inelegível (bloqueada) |
| `FB1008` | Helena Duarte Campos | G3 1446 | CGH → GIG | 27A | Confirmada | Sem check-in · 1 bagagem pequena paga · despacho no balcão |

Datas, partidas, passageiros, poltronas, localizadores e valores são inventados. Os **números de voo G3 e as rotas** foram escolhidos como referência plausível de operações da GOL a partir de Congonhas (ver [Créditos e referências](#créditos-e-referências)).

---

## Identidade visual e créditos

| Elemento | Valor |
| --- | --- |
| Laranja GOL de destaque (`brand`) | `#FF7020` (hover dos botões: `#FF853D`) |
| Laranja de apoio | `brand-strong` `#E85D12` (anéis de foco/realce) · `brand-deep` `#B8480A` (sombras) · `brand-soft` `#FFF0E6` (realce) |
| Preto principal (`ink`) | `#0F100D` |
| Fundo claro (`canvas`) | `#F4F4F1` |
| Superfície (`surface`) | `#FFFFFF` |
| Texto secundário (`muted`) | `#5F645B` |
| Erro (`danger` / `danger-soft`) | `#A12A1F` / `#FBEAE6` |
| Fonte principal | Manrope Variable (Fontsource, local) |
| Fonte mono/técnica | JetBrains Mono Variable (Fontsource, local) |

**Contraste:** sobre o laranja `#FF7020`, os textos usam tinta escura `#0F100D` (~6,3:1), pois branco puro sobre esse laranja não atinge AA. O logo colorido aparece sempre em placa branca; em superfícies escuras é usada a variação branca/negativa (`gol-logo-branco.svg`), derivada dos mesmos traçados.

### Marca e logotipo

- O símbolo do FAST BAG 2.0 (etiqueta de bagagem com marcas de conferência, em `Brand.tsx` e `favicon.svg`) é **próprio do protótipo**.
- O **logotipo da GOL** em `frontend/public/images/gol-logo.svg` foi obtido em fonte pública e é usado como referência visual deste protótipo independente. Ele **não** é acompanhado de slogan e não implica patrocínio, parceria ou endosso da GOL Linhas Aéreas.
- O nome **FAST BAG 2.0 — PROTÓTIPO** e o aviso “Protótipo independente. Não é um sistema oficial da GOL Linhas Aéreas.” aparecem no cabeçalho e no rodapé de todas as telas.
- A etiqueta da tela inicial, o cartão de embarque, o cartão da reserva e as etiquetas emitidas são **ilustrativos/demonstrativos**, com tarjas **“DOCUMENTO DEMONSTRATIVO · SEM VALIDADE”**, **“ILUSTRATIVO”**, **“DEMO”**, **“FB2 · DEMO”** e **“RESERVA FICTÍCIA”**. Os QR Codes desenhados nos cartões de embarque demonstrativos (`DemoQrCode`) são um padrão visual determinístico que **não codifica dados** — a leitura no totem é simulada pela API. Já o **QR Code do bloco “Teste com a sua reserva”** (tela de identificação) e o QR da resposta da API são **QR Codes reais** (gerados com `qrcode.react`): o da tela de identificação codifica a URL pública do formulário (`/reservar`). Os códigos de etiqueta `FB2` + 7 dígitos e os jobs `PRT-…` são fictícios; os cartões de embarque “impressos” existem apenas como job/registro de demonstração.
- A resolução de referência é `1920×1080`; abaixo de `1024 px` o layout se reorganiza em coluna única com rolagem vertical natural.

### Créditos e referências

| Arquivo / dado | Descrição | Autor / Fonte | Licença | Origem |
| --- | --- | --- | --- | --- |
| `frontend/public/images/gol-winglet.jpg` | Winglet de aeronave da GOL em voo | Gustavo Ribeiro Faria | **Domínio público** (CC0) | [Wikimedia Commons — `WingletGol.jpg`](https://commons.wikimedia.org/wiki/File:WingletGol.jpg) |
| `frontend/public/images/gol-logo.svg` | Logotipo da GOL Linhas Aéreas (2015, sem slogan) | Wikimedia Commons | **Domínio público** (arquivo); a marca é protegida e pertence à GOL Linhas Aéreas | [Wikimedia Commons — `Gol Linhas Aéreas Inteligentes logo (2015, without the slogan).svg`](https://commons.wikimedia.org/wiki/File:Gol_Linhas_A%C3%A9reas_Inteligentes_logo_(2015,_without_the_slogan).svg) |
| `frontend/public/images/gol-logo-branco.svg` | Variação branca/negativa do logotipo acima | Derivada localmente dos mesmos traçados | Domínio público (arquivo); marca protegida | — |
| Números de voo G3 e rotas saindo de CGH | Referência para os voos fictícios do seed | Consultas públicas em [FlightAware — voos saindo de CGH](https://www.flightaware.com/live/findflight/CGH/SDU) | Dado factual (número/rota); horários e passageiros são inventados | FlightAware |

O crédito da fotografia aparece no próprio painel da tela inicial, sobre a foto; o crédito do logotipo aparece no rodapé do README e nos comentários de `GolLogo.tsx`. As imagens foram apenas copiadas/otimizadas para uso local.

---

## Verificação realizada

- `npm.cmd run typecheck` (backend + frontend) sem erros.
- `npm.cmd run build` (frontend `tsc --noEmit && vite build`) concluído.
- `npm.cmd test` no backend: **61 testes** em 4 arquivos, todos passando:
  - `api.test.ts` — contrato HTTP, saúde (`stage: 7`, `version: 0.7.0`, `printer: SIMULATED`), privacidade (`GET /api/demo/reservations` → `404`), seed com 8 voos `G3` partindo de `CGH`, 4 logs iniciais (check-in + cartão impresso de `FB1001`/`FB1005`);
  - `domain.test.ts` — QR demonstrativo, elegibilidade, regras de bagagem (resumo, limites, disponibilidade, normalização), código de etiqueta `FB2` + 7 dígitos e validações/geradores do formulário de reserva;
  - `flow.test.ts` — check-in, cartão de embarque (exigência de check-in/elegibilidade, job, histórico, reimpressão, contagem de vias, sem etiquetas), emissão/consulta/impressão simulada de etiquetas, histórico, conclusão, erros 400/404/409, privacidade e atomicidade;
  - `form.test.ts` — opções do formulário (3 bagagens com `maxQuantity: 2`, regras/valores + excesso), criação de reserva com/sem bagagem, pequena (R$ 0), grande (R$ 175), diferenciada (R$ 195), múltiplas bagagens (2 pequenas + 1 grande) + excesso (R$ 275), validação (nome, destino, categoria, excesso só com grande/diferenciada), unicidade de códigos/voos, reserva criada percorrendo o atendimento completo, **bloqueio de atendimento único** e **expiração automática** (reserva expirada removida com filhos/passageiro/voo; seed preservado).
- `npm.cmd run db:reset` executado para recriar o SQLite com o seed atualizado.
- Playwright + Edge (`check-e2e-v6.cjs`, fora do projeto) em `1920×1080`, `1440×900`, `1366×768`, `1280×720`, `1024×768`, `768×1024`, `390×844` e `360×800`:
  - **182 verificações** aprovadas, incluindo: **formulário público** em mobile/desktop (destino em lista fechada; steppers de quantidade 0–2 por categoria — 1 ou 2 grandes, 2 pequenas + 1 grande, diferenciada etc. — com regras/valores oficiais exibidos: pequena incluída, grande R$ 175,00, diferenciada R$ 195,00; excesso R$ 275,00 habilitado só com grande/diferenciada; totais R$ 299,00 → R$ 474,00 → R$ 649,00 (2 grandes) → R$ 749,00 (pequena + grande + excesso) → R$ 944,00 (com diferenciada); validação com foco no primeiro erro; criação com grande + excesso e sem bagagem; falha de rede no envio + retry preservando os dados; botão copiar código; validade/expiração exibidas; "Criar outra reserva" limpando o formulário; códigos únicos); **QR real** na tela de identificação (rótulo acessível e link para `/reservar`); **reserva criada** percorrendo o totem (check-in → cartão → pergunta de bagagem → etiqueta → impressão → conclusão) e depois bloqueada na revisita; **atendimento único** também para `FB1002` (tela "Atendimento já concluído", sem botões de reimpressão/atendimento, API 409 `ATTENDANCE_ALREADY_DONE` em todas as operações, sem novos eventos); QR de `FB1001` indo direto para bagagens; Bruno com falhas de rede + retry no check-in e na impressão do cartão; pergunta de bagagem com **Não** → conclusão → **Voltar às bagagens** → **Sim**; reimpressões na conclusão **antes de concluir**; estado **Atendimento concluído!** sem painel de reimpressão; `FB1004` com limite de 2 grandes, emissão parcial, **Adicionar mais bagagens**, **Voltar às etiquetas** e 3 etiquetas; `FB1005` com check-in já feito indo direto para bagagens (especial); `FB1008` sem pergunta de despacho e com orientação de balcão; `FB1003` sem bagagens; bloqueios `FB1006`/`FB1007`; identificação offline com recuperação; 4 logs iniciais e privacidade na API;
  - **63 medições de layout** sem rolagem horizontal e sem excesso de altura em `1920×1080` (todas as telas do totem — inclusive identificação com o QR real, conclusão com painel de reimpressão antes de concluir, estado concluído e tela de atendimento único — cabem na viewport com o rodapé visível);
  - **0 erros de console** em todos os fluxos (falhas de rede simuladas são contabilizadas à parte);
  - **39 auditorias axe-core** (WCAG 2.0/2.1/2.2 A e AA) com **0 violações** (início, identificação com QR real, confirmação de check-in, check-in confirmado, pergunta de bagagem, seleção, etiquetas, impressão, conclusão pronta/concluída, atendimento único, bloqueios, formulário em mobile/desktop nas etapas de validação/preenchimento/sucesso e mobile e tablet).
- Conferência visual dos screenshots das telas principais em desktop, tablet e mobile.

---

## Etapas entregues

| Etapa | Escopo | Situação |
| --- | --- | --- |
| 1 | Backend Express/TS/SQLite, schema, seed com 8 reservas fictícias e integração Sabre simulada. | Concluída |
| 2 | Identificação por QR demonstrativo/código, tela da reserva, privacidade, remodelagem visual laranja/preto/branco com marca GOL. | Concluída |
| 3 | Check-in simulado (`CheckIns`, `OperationLogs`, tela de check-in, regras de reserva e check-in repetido). | Concluída |
| 4 | Regras e validação de bagagens (`BaggageServices`, limites fictícios por categoria, itens de balcão, tela de seleção). | Concluída |
| 5 | Emissão e impressão simulada de etiquetas (`BaggageTags`, `PrinterService`, cartões demonstrativos, reimpressão). | Concluída |
| 6 | Histórico público (`OperationLogs`), conclusão do atendimento e tratamento de erros com nova tentativa. | Concluída |
| 7 | Testes de todos os cenários (unitários, API, fluxo e Playwright/axe), documentação e versão `0.7.0`. | Concluída |
| Incremento | Cartão de embarque: impressão simulada no check-in, QR vai direto às bagagens, pergunta de despacho, reimpressão do cartão/etiquetas no fim e histórico mais recentes primeiro. | Concluído |
| Incremento | Formulário público de reserva (`/reservar`) com QR Code real na tela de identificação, destino pré-selecionado, bagagem opcional, compra simulada e código para usar no totem. | Concluído |
| Incremento | Atendimento único por reserva: bloqueio de novo atendimento/reimpressão após a conclusão (tela "Atendimento já concluído" e `409 ATTENDANCE_ALREADY_DONE` na API). | Concluído |

Detalhes da API, do banco, das regras fictícias e das integrações simuladas em [`backend/README.md`](backend/README.md).
