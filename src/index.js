import { chromium } from 'playwright';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { login } from './scraper/login.js';
import { scrapePlanos } from './scraper/planos-ensino.js';
import { saveToSupabase } from './scraper/saver.js';
import { scrapeHorarios } from './scraper/horarios.js';
import { scrapeAulasVirtuais } from './scraper/aulas-virtuais.js';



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

    // 2.5 Scrape Schedules & Merge Data
    try {
      const horarios = await scrapeHorarios(page);
      
      // Merge schedule information into existing plans results
      for (const disc of results) {
        const matchingHorario = horarios.find(h => 
          (h.codigo && disc.codigo && h.codigo === disc.codigo) || 
          (h.nome.toLowerCase() === disc.disciplina.toLowerCase())
        );
        
        if (matchingHorario) {
          disc.fase = matchingHorario.fase;
          disc.horario = matchingHorario.horario;
          disc.sala = matchingHorario.sala;
          disc.modalidade_disciplina = matchingHorario.modalidade;
          disc.creditos = matchingHorario.creditos;
        }
      }

      // Add any discipline from schedules page that wasn't found in plans
      for (const h of horarios) {
        const alreadyExists = results.some(disc => 
          (h.codigo && disc.codigo && h.codigo === disc.codigo) || 
          (disc.disciplina && h.nome.toLowerCase() === disc.disciplina.toLowerCase())
        );
        
        if (!alreadyExists) {
          results.push({
            disciplina: h.nome,
            codigo: h.codigo,
            professor: null,
            turma: h.turma,
            periodo: h.semestre,
            fase: h.fase,
            horario: h.horario,
            sala: h.sala,
            modalidade_disciplina: h.modalidade,
            creditos: h.creditos,
            conteudo_programatico: []
          });
        }
      }
    } catch (horarioErr) {
      console.error(`[ERROR] Falha ao extrair disciplinas / horários complementares: ${horarioErr.message}`);
    }

    // 2.7 Scrape Aulas Virtuais & Merge Professor Emails
    try {
      const aulasVirtuais = await scrapeAulasVirtuais(page);
      for (const disc of results) {
        // Encontra correspondência pelo período (semestre) e nome da disciplina
        const match = aulasVirtuais.find(av =>
          (av.semestre && disc.periodo && av.semestre === disc.periodo) &&
          (av.disciplina.toLowerCase() === disc.disciplina.toLowerCase())
        );

        if (match) {
          // Preenche ou atualiza o nome do professor e seu e-mail
          if (match.professor) {
            disc.professor = match.professor;
          }
          disc.professor_email = match.email;
        }
      }
    } catch (aulasVirtuaisErr) {
      console.error(`[ERROR] Falha ao extrair professores e e-mails das Aulas Virtuais: ${aulasVirtuaisErr.message}`);
    }

    // 3. Save Results
    await saveToSupabase(results);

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
    console.log(`Aulas salvas no banco:   ${totalConteudos}`);
    console.log('\n[OK] Processo concluído. Dados persistidos no Supabase.');


  } catch (err) {
    console.error(`\n[FATAL ERROR] O scraper falhou: ${err.message}`);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
