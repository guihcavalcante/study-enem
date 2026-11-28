# ENEM Master AI

Plataforma de treino de alta performance para o ENEM com questões reais (`api.enem.dev`), banco local de contingência, classificação TRI automática, cronômetro por questão, eliminação de distratores, Modo Sniper, diagnóstico cirúrgico com Gemini e Caderno de Erros salvo no `localStorage`.

## Como publicar no GitHub Pages

O projeto já está configurado com `base: './'`, `public/.nojekyll`, `public/404.html` e workflow automático em `.github/workflows/deploy-pages.yml`.

1. Envie o repositório para o GitHub na branch `main`.
2. No repositório, acesse **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. Aguarde a execução do workflow **Deploy ENEM Master AI to GitHub Pages** na aba **Actions** — o site ficará publicado em `https://<seu-usuario>.github.io/<seu-repositorio>/`.

### Sobre a API do ENEM e o Gemini no GitHub Pages

- **Questões reais do ENEM:** no GitHub Pages, o frontend consulta diretamente a API pública `https://api.enem.dev/v1/exams` (com CORS aberto) e ativa automaticamente o plano B com 5 questões reais embutidas caso a API externa demore.
- **Modo Convidado + Nuvem (Firebase Auth & Firestore):** o aluno pode resolver questões imediatamente sem login (com persistência automática no `localStorage`). Ao clicar em **Entrar / Salvar Progresso na Nuvem** no topo, o histórico de tentativas, ofensiva, nota TRI e Caderno de Erros são mesclados automaticamente com o Firestore. O login com Google já vem habilitado; para usar também **E-mail e senha**, ative o provedor em **Firebase Console → Authentication → Sign-in method**.
- **Recursos de IA (Gemini):** como o GitHub Pages hospeda apenas arquivos estáticos e a chave `GEMINI_API_KEY` nunca deve ser exposta no navegador, para habilitar a classificação e o diagnóstico cirúrgico via Gemini em produção:
  1. Hospede o servidor `server.ts` (ex.: Cloud Run, Render ou Railway) com `GEMINI_API_KEY` e `CORS_ORIGIN=https://<seu-usuario>.github.io`.
  2. No GitHub, acesse **Settings → Secrets and variables → Actions → Variables** e crie a variável `VITE_API_BASE_URL` apontando para a URL do seu servidor (ex.: `https://seu-backend.run.app`).

## Como rodar localmente

```bash
npm install
cp .env.example .env
# Preencha GEMINI_API_KEY no arquivo .env
npm run dev
```

Acesse `http://localhost:3000`.
