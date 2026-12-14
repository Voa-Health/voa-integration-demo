# Prontuário de exemplo — integração Voa

Um prontuário eletrônico (PEP) fictício que mostra como integrar o [plugin da Voa](https://docs.voa.health) com **[ticket do parceiro](https://docs.voa.health/integracao/plugin/ticket)**: o servidor do prontuário troca o segredo do parceiro e o identificador do médico por um ticket de uso único, e o plugin abre na consulta já autenticado — ou pede login na Voa uma única vez pelo popup.

Demo publicada: https://integration-demo.voa.health (usa as credenciais de demonstração da própria Voa; basta ter uma conta Voa).

> Os dados do paciente são fictícios, mas a demo usa a produção da Voa: a consulta e o vínculo são criados de verdade na organização que você escolher.

O contrato completo (cadastro, parâmetros, eventos, regras de organização, revogação e erros) está na [documentação do ticket do parceiro](https://docs.voa.health/integracao/plugin/ticket).

## Como funciona

```mermaid
sequenceDiagram
    actor M as Médico
    participant B as Navegador (PEP + plugin)
    participant S as Servidor do PEP
    participant V as Voa (api.voa.health)

    opt Fluxo opcional — vincular antes (Conectar)
        M->>B: Conectar
        B->>S: POST /api/voa/ticket
        S->>V: POST /oauth/token (token-exchange doctor-id → plugin-ticket, HTTP Basic)
        V-->>S: ticket (uso único, 5 min) + authorized
        S-->>B: ticket
        B->>B: VoaPlugin.instance.authorize({ ticket })
        B->>V: Popup Voa (login + escolha da organização)
        V-->>B: voa.plugin.authorize.succeeded / failed
    end

    M->>B: Conectar e abrir
    B->>S: POST /api/voa/ticket
    S->>V: POST /oauth/token (token-exchange doctor-id → plugin-ticket, HTTP Basic)
    V-->>S: ticket novo (uso único, 5 min) + authorized
    S-->>B: ticket
    B->>B: VoaPlugin.instance.init({ ticket }) e mount({ doctorId, patientId, consultationId })
    Note over B,V: Se o médico já vinculou a conta, o plugin abre direto.<br/>Se não, o próprio plugin mostra "Entrar na Voa" uma vez.
    M->>B: "Preencher prontuário" na Voa
    B->>B: evento voa.plugin.ehr.fill → campo Evolução
    M->>B: Fechar Voa
    B->>B: VoaPlugin.instance.unmount()
```

Regras que valem para qualquer integração:

- O `client_secret` fica só no servidor. Ele nunca vai para o navegador, para uma URL ou para o log.
- O servidor se autentica no `POST /oauth/token` com HTTP Basic (`client_secret_basic`).
- O ticket é de uso único e vale por 5 minutos: peça um ticket novo a cada `authorize` e a cada `mount`.
- `Conectar` (`authorize`) é opcional: conectar antes faz o botão principal virar **Abrir** e entrar direto; sem conectar, **Conectar e abrir** pede login na Voa uma única vez pelo próprio plugin. Quando já está conectado, **Conectar** some.
- Os tokens da Voa ficam só em memória no plugin — nada vai para `localStorage`, `sessionStorage`, IndexedDB ou cookies.
- A revogação do vínculo é feita pelo médico ou pela administração em **Configurações → Organização → Integrações** na Voa.

## Onde está cada parte

| Arquivo | O que faz |
| --- | --- |
| [`src/lib/voa.ts`](src/lib/voa.ts) | URL da API da Voa e chamada `POST /oauth/token` (`token-exchange`) com HTTP Basic |
| [`src/lib/plugin.ts`](src/lib/plugin.ts) | URL do script `plugin.js` da Voa |
| [`src/app/api/voa/ticket/route.ts`](src/app/api/voa/ticket/route.ts) | Endpoint do PEP que emite um ticket novo para o médico da sessão |
| [`src/app/ehr-page.tsx`](src/app/ehr-page.tsx) | Tela do prontuário: carrega `plugin.js`, status da conexão, botões **Conectar** (`authorize`) e **Conectar e abrir**/**Abrir** (`init` + `mount`), eventos `voa.plugin.authorize.*`, `voa.plugin.ehr.fill` e `voa.plugin.error.auth` |
| [`src/app/ehr-mock.tsx`](src/app/ehr-mock.tsx) | Prontuário fictício em volta da integração (menu, paciente, sinais vitais); não fala com a Voa |

## Rodar com o seu parceiro

Pré-requisitos: Node 20.9+, pnpm e credenciais de parceiro (`client_id` e `client_secret`) emitidas pela Voa. Para solicitar, escreva para [integration@voahealth.com](mailto:integration@voahealth.com) seguindo as instruções de [como obter `client_id` e `client_secret`](https://docs.voa.health/integracao/plugin/ticket#cadastro).

```sh
pnpm install
cp .env.example .env.local   # preencha VOA_CLIENT_ID e VOA_CLIENT_SECRET
pnpm dev
```

Abra http://localhost:3000 e teste os dois caminhos:

1. **Conectar** e depois **Abrir**: o popup vincula a conta Voa sem montar o plugin; o status vira "Conectado à Voa" e **Abrir** abre direto.
2. **Conectar e abrir** (sem conectar antes): o próprio plugin mostra **Entrar na Voa** uma vez; depois do vínculo, o botão vira **Abrir** e as próximas aberturas entram direto.

## Erros comuns

| Sintoma | Causa |
| --- | --- |
| "Não foi possível obter o ticket da Voa (invalid_client)" | `VOA_CLIENT_ID` ou `VOA_CLIENT_SECRET` errado, ou parceiro inativo |
| "O navegador bloqueou o popup da Voa" | Bloqueador de popups ativo; permita popups para a origem do prontuário |
| "O ticket expirou ou já foi usado" | Ticket venceu (5 min) ou foi reutilizado; tente novamente para gerar um novo |
| "Sua conta não pertence a nenhuma organização aceita" | O médico não está em nenhuma organização permitida pela regra do parceiro |
| "A sessão da Voa expirou ou foi revogada" | A sessão terminou ou o vínculo foi removido na Voa; feche e abra a Voa novamente |
