import { chromium } from 'playwright';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { login } from './scraper/login.js';
import { scrapePlanos } from './scraper/planos-ensino.js';
import { saveResults, saveExcelResults } from './scraper/saver.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const username = process.env.SATC_USERNAME;
  const password = process.env.SATC_PASSWORD;
  const headless = process.env.HEADLESS !== 'false'; // Default to headless=true if not specified as false

  console.log('========================================');
  console.log('       SCRAPER PLANOS DE ENSINO SATC    ');
  console.log('========================================');

  if (!username || !password) {
    console.error('[ERROR] SATC_USERNAME ou SATC_PASSWORD não estão definidos no arquivo .env');
    console.error('Por favor, edite o arquivo .env no diretório raiz e preencha as suas credenciais.');
    process.exit(1);
  }

  console.log(`[INFO] Iniciando navegador (Headless: ${headless})...`);
  const browser = await chromium.launch({
    headless: headless,
    args: headless ? [] : ['--start-maximized']
  });
  
  // Use null viewport to inherit maximized OS settings during visual debugging
  const context = await browser.newContext(headless ? {} : { viewport: null });
  const page = await context.newPage();

  try {
    // 1. Authenticate
    await login(page, username, password);

    // 2. Scrape Teaching Plans
    const results = await scrapePlanos(page);

    // 3. Save Results
    const outputDir = path.join(__dirname, '../output');
    saveResults(results, outputDir);
    await saveExcelResults(results, outputDir);

    // 4. Console Summary
    const totalDisciplinas = results.length;
    const erroredDisciplinas = results.filter(r => r.error).length;
    const totalConteudos = results.reduce((acc, r) => acc + (r.conteudo_programatico ? r.conteudo_programatico.length : 0), 0);

    console.log('\n========================================');
    console.log('       RELATÓRIO DE FINALIZAÇÃO        ');
    console.log('========================================');
    console.log(`Disciplinas encontradas: ${totalDisciplinas}`);
    console.log(`Disciplinas processadas: ${totalDisciplinas - erroredDisciplinas}`);
    console.log(`Disciplinas com erro:    ${erroredDisciplinas}`);
    console.log(`Conteúdos extraídos:    ${totalConteudos}`);
    console.log('\nJSON:');
    console.log('output/planos_ensino.json');
    console.log('\nCSV:');
    console.log('output/planos_ensino.csv');
    console.log('\nEXCEL (Planilha por abas):');
    console.log('output/planos_ensino.xlsx');
    console.log('\n[OK] Processo concluído.');

  } catch (err) {
    console.error(`\n[FATAL ERROR] O scraper falhou: ${err.message}`);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
