# SATC Planos de Ensino Scraper (Parte 1)

Este é um scraper automatizado desenvolvido em Node.js utilizando a biblioteca **Playwright** para extrair o Conteúdo Programático dos Planos de Ensino das disciplinas diretamente do portal acadêmico da SATC e salvá-los no Supabase.

Este projeto é a **primeira parte** do ecossistema. A segunda parte é o **Discy**, um painel acadêmico premium para visualizar esses dados de forma moderna.

---

## 🔄 Como o Ecossistema Funciona

```text
[Portal Acadêmico SATC] ──(Playwright Scraper)──> [Supabase DB] <──(Next.js WebApp)── [Discy]
```

1. **Scraper (Este Projeto)**: Acessa o portal, extrai as disciplinas/aulas e salva no Supabase.
2. **[Discy](https://github.com/Luan-zanardo/Discy) (Parte 2)**: Conecta-se ao mesmo banco de dados e exibe os dados em uma interface moderna e responsiva.

---

## 🚀 Como Configurar e Executar

### 1. Requisitos
- **Node.js** (versão 18 ou superior)

### 2. Instalar Dependências
Execute no terminal da pasta do projeto:
```bash
npm install
npx playwright install chromium
```

### 3. Configurar as Credenciais
Configure o arquivo [`.env`](file:///C:/Users/luanz/Desktop/horarios%20das%20disciplinas%20SATC/.env) na raiz do projeto com as seguintes variáveis:
```env
SATC_USERNAME=seu_usuario
SATC_PASSWORD=sua_senha
HEADLESS=true

SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_KEY=sua-chave-anon-ou-service-role
```
> 💡 **Dica:** `HEADLESS=true` executa em segundo plano. Mude para `false` se quiser ver o navegador abrindo e clicando na tela.

### 4. Criar o Banco de Dados (Supabase)
Execute o script SQL contido no arquivo [`schema.sql`](file:///C:/Users/luanz/Desktop/horarios%20das%20disciplinas%20SATC/schema.sql) dentro do editor SQL do seu painel do Supabase antes de rodar o scraper pela primeira vez.

### 5. Executar a Automação
- **Mais Fácil (Windows)**: Dê um duplo clique no arquivo [`iniciar.bat`](file:///C:/Users/luanz/Desktop/horarios%20das%20disciplinas%20SATC/iniciar.bat).
- **Via Terminal**: Execute o comando `npm start`.

---

## 🔗 Link para o Segundo Projeto (Dashboard)
Acesse a segunda parte do projeto para visualizar os dados de forma moderna:
👉 **[Discy — Painel Acadêmico Pessoal Premium](https://github.com/Luan-zanardo/Discy)**
