# SATC Planos de Ensino Scraper

Este é um scraper automatizado desenvolvido em Node.js utilizando a biblioteca **Playwright** para extrair o Conteúdo Programático dos Planos de Ensino das disciplinas atuais diretamente do portal acadêmico da SATC.

---

## 🚀 Como Configurar e Executar

### 1. Requisitos
- **Node.js** (versão 18 ou superior)
- **npm** (incluso com o Node.js)

### 2. Instalar Dependências (Apenas na primeira vez)
Abra um terminal na pasta do projeto e execute os comandos:
```bash
npm install
npx playwright install chromium
```

### 3. Configurar suas Credenciais
1. O arquivo [`.env`](file:///C:/Users/luanz/Desktop/horarios%20das%20disciplinas%20SATC/.env) **já foi criado** para você na raiz do projeto contendo suas credenciais inseridas anteriormente.
2. Caso precise reiniciar as configurações ou compartilhar o projeto, você pode copiar o arquivo [`.env.example`](file:///C:/Users/luanz/Desktop/horarios%20das%20disciplinas%20SATC/.env.example), renomeá-lo para `.env` (removendo o `.example` do nome) e preencher os dados:
   ```env
   SATC_USERNAME=seu_usuario_ou_matricula
   SATC_PASSWORD=sua_senha_do_portal
   HEADLESS=true
   ```
   > 💡 **Dica:** O parâmetro `HEADLESS=true` faz o navegador rodar em segundo plano de forma muito mais rápida. Se quiser ver a automação abrindo e clicando na tela, mude para `HEADLESS=false`.

### 4. Executar a Automação
Você pode rodar o scraper de duas formas:
- **Duplo Clique (Mais Fácil)**: Basta dar um duplo clique no arquivo [`iniciar.bat`](file:///C:/Users/luanz/Desktop/horarios%20das%20disciplinas%20SATC/iniciar.bat) localizado na raiz do projeto.
- **Via Terminal**: Execute o comando `npm start` no terminal da pasta do projeto.

---

## 📂 Estrutura de Arquivos de Saída

Os arquivos coletados serão gravados na pasta `output/`:

1. 📊 **`output/planos_ensino.xlsx` (Excel)**:
   - **Aba "Geral Consolidado"**: Reúne as aulas de **todas** as matérias juntas, ordenadas em ordem cronológica por data. Possui uma coluna extra identificando a qual disciplina aquela aula pertence.
   - **Abas Individuais**: Cada disciplina possui sua própria aba separada contendo as colunas: `Aula`, `Dia`, `Dia da Semana`, `Modalidade` (Presencial/EAD/Remoto), `Tipo` (Avaliação, Trabalho, Evento, Aula normal), `Descrição` e `Texto Original`.

2. 📄 **`output/planos_ensino.json`**:
   Estrutura de dados completa contendo os metadados das matérias e as aulas aninhadas.

3. 📄 **`output/planos_ensino.csv`**:
   Exportação tradicional em tabela plana unificada.

---

## 🛠️ Tecnologias Utilizadas
- [Playwright](https://playwright.dev/) - Navegação automatizada
- [exceljs](https://github.com/exceljs/exceljs) - Geração e estilização de planilhas Excel avançadas
- [dotenv](https://github.com/motdotla/dotenv) - Gestão segura de dados sensíveis
