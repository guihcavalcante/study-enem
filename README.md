# ENEM Master AI (`study-enem`)

[![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-Static%20SPA-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-DD2C00?logo=firebase&logoColor=white)](https://firebase.google.com/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-SDK-4285F4?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222222?logo=githubpages&logoColor=white)](https://guihcavalcante.github.io/study-enem/)

> **Acesse ao vivo no GitHub Pages:** [https://guihcavalcante.github.io/study-enem/](https://guihcavalcante.github.io/study-enem/)

Plataforma web de treino de alta performance para o **ENEM**, projetada com foco em gestão de tempo, coerência psicométrica (**TRI**), eliminação ativa de distratores e revisão inteligente de erros — com arquitetura **100% Static-Ready** (sem backend obrigatório) e persistência híbrida entre **Modo Convidado (`LocalStorage`)** e **Nuvem (`Firebase Auth + Firestore`)**.

---

## Visão Geral do Produto

- **Porta de Entrada & Hub Modular:** tela inicial de boas-vindas com escolha clara entre **Continuar como Visitante (Modo Rápido)** e **Entrar / Criar Conta**, dando acesso a três módulos integrados no menu superior e na barra lateral:
  - **Treino Cirúrgico por Assunto:** barra de busca livre para qualquer micro-assunto estudado (ex.: *Porcentagem e Razão*, *Progressão Aritmética*, *Eletroquímica*, *Era Vargas*) + sugestões rápidas de alta incidência. Expande termos e símbolos reais de enunciados via Gemini (ou dicionário semântico local), varre em paralelo 7 edições oficiais do ENEM (`2017–2023`) na `api.enem.dev` com cache em memória/`sessionStorage` e ordena exclusivamente questões oficiais correspondentes ao tema por relevância.
  - **Modo Simulado (Prova & TRI):** ambiente completo com questões reais de provas anteriores (`api.enem.dev` + fallback local de 5 questões reais), filtros por edição/área/nível TRI, **Modo Sniper**, cronômetro adaptativo (`2:00` âmbar, `3:00` vermelho), eliminação de distratores (tesoura) e marcação de **Chute**.
  - **Caderno de Erros:** revisão direcionada por área das questões salvas com análise completa de distratores e alertas TRI.
- **Classificação TRI & Matriz INEP:** classificação automática por assunto específico, nível TRI (`Fácil`, `Médio`, `Difícil`) e habilidade INEP (`H<n> - Competência <n>`).
- **Atalhos de Teclado no Desktop:** `A–E` para selecionar alternativas, `Enter` para confirmar resposta e `← / →` para navegar entre questões.
- **Diagnóstico Cirúrgico com IA (Gemini SDK):** analisa a pegadinha/distrator que induziu ao erro, emite alerta de coerência TRI considerando chute e tempo gasto, exibe resolução passo a passo e sintetiza o conceito-chave.

---

## Lógica de Coerência TRI

No ENEM, a nota final não depende apenas da quantidade bruta de acertos, mas da **coerência pedagógica** do padrão de respostas segundo a Teoria de Resposta ao Item (TRI). O motor em `src/utils/triEngine.ts` modela essa dinâmica em tempo real:

1. **Pesos por Nível de Dificuldade:** acertos e erros recebem pesos distintos para itens classificados como `Fácil`, `Médio` e `Difícil`, partindo de uma linha de base de `500` pontos até o teto estimado de `940`.
2. **Detecção de Incoerência (Chute Estatístico):** errar questões fáceis enquanto acerta questões difíceis — especialmente quando marcadas como **Chute** — reduz o índice de **Coerência (%)** e aplica penalidade proporcional na nota estimada, refletindo o comportamento do modelo logístico de 3 parâmetros do INEP.
3. **Sinalização em Tempo Real:** o painel lateral traduz o padrão de respostas em três estados (`Alta coerência`, `Regular` e `Atenção TRI`), ajudando o estudante a priorizar segurança absoluta nos itens fáceis e médios antes de gastar tempo nos difíceis.

---

## Arquitetura Híbrida & 100% Static-Ready

O projeto foi desenhado para rodar como uma **Single Page Application (SPA) estática** no GitHub Pages, eliminando custos e manutenção de servidor dedicado:

```text
Navegador (React 19 + Vite + Tailwind CSS v4)
 ├── Questões ENEM  ──► api.enem.dev (CORS aberto + cache TTL) ──► Fallback local (5 questões reais)
 ├── Persistência   ──► Modo Convidado (LocalStorage imediato)
 │                  └── Conta Opcional (Firebase Auth: Google / E-mail) ──► Merge automático ──► Cloud Firestore
 └── IA (Gemini)    ──► Proxy externo opcional (VITE_API_BASE_URL) ou @google/genai (VITE_GEMINI_API_KEY)
```

### Persistência Híbrida (`LocalStorage` + `Firebase`)

1. **Acesso Imediato (Zero Fricção):** qualquer estudante pode entrar e resolver questões sem cadastro. Tentativas, ofensiva, nota TRI e Caderno de Erros ficam persistidos automaticamente no `localStorage`.
2. **Sincronização Automática na Nuvem:** ao clicar em **Entrar / Salvar Progresso na Nuvem** no topo, o usuário pode autenticar via **Google (OAuth)** ou **E-mail e senha**. O módulo `src/utils/cloudSync.ts` realiza um *merge* bidirecional sem duplicações entre o histórico local e o Firestore, mantendo todos os dispositivos sincronizados.
3. **Regras de Segurança (`firestore.rules`):** acesso estritamente isolado por usuário autenticado e com e-mail verificado (`/users/{uid}/attempts` e `/users/{uid}/savedErrors`), com validação de schema, limites de tamanho e bloqueio padrão para qualquer outra rota.

> **Nota para administradores do Firebase:** o provedor **Google** já vem ativo no projeto. Para habilitar também cadastro via **E-mail e senha**, ative o provedor em **Firebase Console → Authentication → Sign-in method → E-mail/senha**.

---

## Como Rodar Localmente

### Pré-requisitos
- **Node.js 20+** (recomendado Node 22)

### Instalação e Execução

```bash
git clone https://github.com/guihcavalcante/study-enem.git
cd study-enem
npm install --legacy-peer-deps
npm run dev
```

Acesse `http://localhost:3000`.

### Scripts Disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor Vite na porta `3000` |
| `npm run build` | Gera o bundle estático otimizado em `dist/` |
| `npm run preview` | Pré-visualiza localmente o build de produção |
| `npm run lint` | Executa checagem estrita de tipos (`tsc --noEmit`) |
| `npm run generate-index` | Gera/atualiza `public/enem-index.json` (2009–2023) via `gemini-2.5-flash` |
| `npm test` | Roda toda a suíte de testes unitários (`node:test`) |

### Variáveis de Ambiente Opcionais (`.env`)

A plataforma funciona imediatamente sem nenhuma variável configurada (questões reais do ENEM, motor TRI, Caderno de Erros e sincronização Firebase). Para habilitar também a classificação e o diagnóstico via Gemini:

```bash
cp .env.example .env
```

- **`VITE_API_BASE_URL`** *(recomendado para produção)*: URL de um proxy próprio que encaminha chamadas ao Gemini sem expor chaves no bundle estático.
- **`VITE_GEMINI_API_KEY`** *(opcional para deploys estáticos)*: chave do Google AI Studio para chamadas diretas via `@google/genai`. **Importante:** como variáveis `VITE_*` ficam visíveis no código enviado ao navegador, restrinja a chave por **HTTP Referrer** (`https://guihcavalcante.github.io/*`) no Google Cloud Console.

---

## Índice Semântico Automatizado & Deploy Contínuo (GitHub Actions)

O repositório conta com dois workflows integrados:

1. **Robô de Indexação (`.github/workflows/generate-index.yml`):**
   - Dispare manualmente em **Actions → Atualizar Índice Semântico ENEM → Run workflow** (ou automaticamente ao alterar `scripts/generate-index.mjs`).
   - Requer apenas o secret **`GEMINI_API_KEY`** configurado em **Settings → Secrets and variables → Actions**.
   - Baixa todas as provas oficiais de **2009 a 2023** (`api.enem.dev`), classifica em lotes de 50 com `gemini-2.5-flash` (`year`, `index`, `area`, `assuntos`, `nivel_tri`, `habilidade_inep`), salva em `public/enem-index.json` e faz `git commit` + `git push` automático para `main`.
2. **Deploy no GitHub Pages (`.github/workflows/deploy-pages.yml`):**
   - Publica automaticamente em **[https://guihcavalcante.github.io/study-enem/](https://guihcavalcante.github.io/study-enem/)** a cada push na `main` ou conclusão da atualização do índice, utilizando `npm install --legacy-peer-deps` e `base: './'`.
