import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';
import { createClient } from '@supabase/supabase-js';

/**
 * Escapes values for CSV storage according to RFC 4180.
 * @param {any} val
 * @returns {string} Escaped string.
 */
function escapeCsvValue(val) {
  if (val === null || val === undefined) return '';
  let str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    str = '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Evaluates the day of the week from DD/MM/YYYY date format.
 * @param {string} dateStr
 * @returns {string} Portuguese day of the week.
 */
function getDiaDaSemana(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('/');
  if (parts.length !== 3) return '';
  
  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed in JS Date
  const year = parseInt(parts[2], 10);
  
  const date = new Date(year, month, day);
  const days = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado'
  ];
  return days[date.getDay()] || '';
}

/**
 * Classifies class modality (Presencial, EAD, Remoto, Outra).
 * @param {string} text
 * @returns {string}
 */
function getModalidade(text) {
  if (!text) return 'Outra';
  const lower = text.toLowerCase();
  if (lower.includes('presencial')) return 'Presencial';
  if (lower.includes('ead')) return 'EAD';
  if (lower.includes('remota') || lower.includes('teams') || lower.includes('virtual') || lower.includes('online')) return 'Remoto';
  return 'Outra';
}

/**
 * Classifies activity type (Avaliação, Trabalho, Evento, Aula normal).
 * @param {string} text
 * @returns {string}
 */
function getTipoAtividade(text) {
  if (!text) return 'Aula normal';
  const lower = text.toLowerCase();
  if (
    lower.includes('prova') || 
    lower.includes('teste') || 
    lower.includes('avaliação') || 
    lower.includes('avaliativo') || 
    /\ba[0-3]\b/i.test(lower) || 
    /\bn-?1\b/i.test(lower)
  ) {
    return 'Avaliação';
  }
  if (
    lower.includes('trabalho') || 
    lower.includes('projeto') || 
    lower.includes('desafio') || 
    lower.includes('entrega') || 
    lower.includes('apresentação') || 
    lower.includes('redesign')
  ) {
    return 'Trabalho';
  }
  if (
    lower.includes('recepção') || 
    lower.includes('evento') || 
    lower.includes('palestra') || 
    lower.includes('workshop') || 
    lower.includes('calouro')
  ) {
    return 'Evento';
  }
  return 'Aula normal';
}

/**
 * Saves extracted plans to JSON and CSV formats.
 * @param {Array} results - Scraped teaching plans.
 * @param {string} outputDir - Directory to save output files.
 */
export function saveResults(results, outputDir) {
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 1. Save JSON
  const jsonPath = path.join(outputDir, 'planos_ensino.json');
  fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2), 'utf-8');

  // 2. Save CSV
  const csvPath = path.join(outputDir, 'planos_ensino.csv');
  const csvHeaders = ['disciplina', 'codigo', 'professor', 'numero', 'data', 'descricao', 'texto_original'];
  const csvRows = [csvHeaders.join(',')];

  for (const disc of results) {
    const dName = escapeCsvValue(disc.disciplina);
    const dCode = escapeCsvValue(disc.codigo);
    const dProf = escapeCsvValue(disc.professor);

    if (disc.conteudo_programatico && disc.conteudo_programatico.length > 0) {
      for (const item of disc.conteudo_programatico) {
        const itemNum = escapeCsvValue(item.numero);
        const itemData = escapeCsvValue(item.data);
        const itemDesc = escapeCsvValue(item.descricao);
        const itemOrig = escapeCsvValue(item.texto_original);

        csvRows.push([dName, dCode, dProf, itemNum, itemData, itemDesc, itemOrig].join(','));
      }
    } else {
      csvRows.push([dName, dCode, dProf, '', '', '', ''].join(','));
    }
  }

  fs.writeFileSync(csvPath, csvRows.join('\n'), 'utf-8');
}

/**
 * Saves extracted plans to an Excel workbook with sheets per discipline.
 * @param {Array} results - Scraped teaching plans.
 * @param {string} outputDir - Directory to save output files.
 * @returns {Promise<string>} Saved spreadsheet path.
 */
/**
 * Parses date string in DD/MM/YYYY format into Date object.
 * @param {string} dateStr
 * @returns {Date}
 */
function parseDate(dateStr) {
  if (!dateStr) return new Date(9999, 11, 31); // Empty dates go to the end
  const parts = dateStr.split('/');
  if (parts.length !== 3) return new Date(9999, 11, 31);
  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const year = parseInt(parts[2], 10);
  return new Date(year, month, day);
}

/**
 * Saves extracted plans to an Excel workbook with sheets per discipline and a consolidated sheet.
 * @param {Array} results - Scraped teaching plans.
 * @param {string} outputDir - Directory to save output files.
 * @returns {Promise<string>} Saved spreadsheet path.
 */
export async function saveExcelResults(results, outputDir) {
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SATC Scraper';

  // 1. Gather and sort consolidated rows chronologically
  const consolidatedRows = [];
  for (const disc of results) {
    if (disc.conteudo_programatico && disc.conteudo_programatico.length > 0) {
      for (const item of disc.conteudo_programatico) {
        consolidatedRows.push({
          disciplina: disc.disciplina,
          aula: item.numero,
          dia: item.data || '',
          dia_da_semana: getDiaDaSemana(item.data),
          modalidade: getModalidade(item.texto_original),
          tipo: getTipoAtividade(item.descricao || item.texto_original),
          descricao: item.descricao || '',
          texto_original: item.texto_original || '',
          dateObj: parseDate(item.data)
        });
      }
    }
  }

  // Sort chronologically by date
  consolidatedRows.sort((a, b) => a.dateObj - b.dateObj);

  // 2. Add "Geral Consolidado" sheet first
  const consSheet = workbook.addWorksheet('Geral Consolidado');
  consSheet.columns = [
    { header: 'Disciplina/Matéria', key: 'disciplina', width: 35 },
    { header: 'Aula', key: 'aula', width: 8 },
    { header: 'Dia', key: 'dia', width: 14 },
    { header: 'Dia da Semana', key: 'dia_da_semana', width: 16 },
    { header: 'Modalidade', key: 'modalidade', width: 16 },
    { header: 'Tipo', key: 'tipo', width: 16 },
    { header: 'Descrição', key: 'descricao', width: 60 },
    { header: 'Texto Original', key: 'texto_original', width: 60 }
  ];

  // Format headers for Consolidated sheet (Dark Blue)
  const consHeaderRow = consSheet.getRow(1);
  consHeaderRow.font = { name: 'Arial', family: 4, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  consHeaderRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0D47A1' } // Dark Blue
  };
  consHeaderRow.alignment = { vertical: 'middle', horizontal: 'center' };

  for (const row of consolidatedRows) {
    consSheet.addRow(row);
  }

  // Set Consolidated column styles
  consSheet.getColumn('disciplina').alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  consSheet.getColumn('descricao').alignment = { wrapText: true, vertical: 'top' };
  consSheet.getColumn('texto_original').alignment = { wrapText: true, vertical: 'top' };
  consSheet.getColumn('aula').alignment = { horizontal: 'center', vertical: 'top' };
  consSheet.getColumn('dia').alignment = { horizontal: 'center', vertical: 'top' };
  consSheet.getColumn('dia_da_semana').alignment = { horizontal: 'center', vertical: 'top' };
  consSheet.getColumn('modalidade').alignment = { horizontal: 'center', vertical: 'top' };
  consSheet.getColumn('tipo').alignment = { horizontal: 'center', vertical: 'top' };

  consSheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD3D3D3' } },
        left: { style: 'thin', color: { argb: 'FFD3D3D3' } },
        bottom: { style: 'thin', color: { argb: 'FFD3D3D3' } },
        right: { style: 'thin', color: { argb: 'FFD3D3D3' } }
      };
    });
  });

  // 3. Add individual sheets per discipline
  for (const disc of results) {
    let sheetName = disc.disciplina
      .replace(/[:\\/\?\*\[\]]/g, '')
      .substring(0, 31)
      .trim();

    let finalSheetName = sheetName;
    let counter = 1;
    while (workbook.getWorksheet(finalSheetName)) {
      finalSheetName = `${sheetName.substring(0, 28)}_${counter++}`;
    }

    const worksheet = workbook.addWorksheet(finalSheetName);

    worksheet.columns = [
      { header: 'Aula', key: 'aula', width: 8 },
      { header: 'Dia', key: 'dia', width: 14 },
      { header: 'Dia da Semana', key: 'dia_da_semana', width: 16 },
      { header: 'Modalidade', key: 'modalidade', width: 16 },
      { header: 'Tipo', key: 'tipo', width: 16 },
      { header: 'Descrição', key: 'descricao', width: 60 },
      { header: 'Texto Original', key: 'texto_original', width: 60 }
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.font = { name: 'Arial', family: 4, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1B5E20' } // Green header
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

    if (disc.conteudo_programatico && disc.conteudo_programatico.length > 0) {
      for (const item of disc.conteudo_programatico) {
        const diaSemana = getDiaDaSemana(item.data);
        const modalidade = getModalidade(item.texto_original);
        const tipo = getTipoAtividade(item.descricao || item.texto_original);

        worksheet.addRow({
          aula: item.numero,
          dia: item.data || '',
          dia_da_semana: diaSemana,
          modalidade: modalidade,
          tipo: tipo,
          descricao: item.descricao || '',
          texto_original: item.texto_original || ''
        });
      }
    } else {
      worksheet.addRow({
        aula: '',
        dia: '',
        dia_da_semana: '',
        modalidade: '',
        tipo: '',
        descricao: disc.error ? `Erro: ${disc.error}` : 'Nenhum conteúdo programático encontrado',
        texto_original: ''
      });
    }

    worksheet.getColumn('descricao').alignment = { wrapText: true, vertical: 'top' };
    worksheet.getColumn('texto_original').alignment = { wrapText: true, vertical: 'top' };
    
    worksheet.getColumn('aula').alignment = { horizontal: 'center', vertical: 'top' };
    worksheet.getColumn('dia').alignment = { horizontal: 'center', vertical: 'top' };
    worksheet.getColumn('dia_da_semana').alignment = { horizontal: 'center', vertical: 'top' };
    worksheet.getColumn('modalidade').alignment = { horizontal: 'center', vertical: 'top' };
    worksheet.getColumn('tipo').alignment = { horizontal: 'center', vertical: 'top' };

    worksheet.eachRow((row) => {
      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFD3D3D3' } },
          left: { style: 'thin', color: { argb: 'FFD3D3D3' } },
          bottom: { style: 'thin', color: { argb: 'FFD3D3D3' } },
          right: { style: 'thin', color: { argb: 'FFD3D3D3' } }
        };
      });
    });
  }

  const xlsxPath = path.join(outputDir, 'planos_ensino.xlsx');
  await workbook.xlsx.writeFile(xlsxPath);
  return xlsxPath;
}

/**
 * Saves extracted plans directly to a Supabase database.
 * @param {Array} results - Scraped teaching plans.
 */
export async function saveToSupabase(results) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('\n[ERROR] SUPABASE_URL ou SUPABASE_KEY não estão configurados no arquivo .env');
    console.error('Por favor, edite seu arquivo .env e adicione essas variáveis para salvar no banco de dados.');
    throw new Error('Supabase credentials missing.');
  }

  console.log('\n[INFO] Conectando ao Supabase...');
  const supabase = createClient(supabaseUrl, supabaseKey);

  console.log('[INFO] Sincronizando dados com o Supabase...');
  let totalInserido = 0;

  for (const disc of results) {
    if (disc.error) {
      console.log(`[WARNING] Pulando inserção de disciplina com erro de scraping: ${disc.disciplina}`);
      continue;
    }

    try {
      // 1. Verificar se a disciplina já existe pelo nome, turma e período
      const { data: existing, error: findError } = await supabase
        .from('disciplinas')
        .select('id')
        .eq('nome', disc.disciplina)
        .eq('turma', disc.turma || '')
        .eq('periodo', disc.periodo || '')
        .maybeSingle();

      if (findError) {
        console.error(`[ERROR] Erro ao buscar disciplina "${disc.disciplina}":`, findError.message);
        continue;
      }

      let disciplinaId;
      if (existing) {
        disciplinaId = existing.id;
        console.log(`[INFO] Disciplina "${disc.disciplina}" encontrada no banco (ID: ${disciplinaId}). Atualizando metadados...`);
        
        // Atualiza metadados caso tenham mudado
        const { error: updateError } = await supabase
          .from('disciplinas')
          .update({
            professor: disc.professor,
            fase: disc.fase,
            horario: disc.horario,
            sala: disc.sala,
            modalidade: disc.modalidade_disciplina,
            creditos: disc.creditos,
            professor_email: disc.professor_email
          })
          .eq('id', disciplinaId);

        if (updateError) {
          console.error(`[ERROR] Erro ao atualizar disciplina:`, updateError.message);
        }

        // Deleta as aulas antigas para reinserir as atuais atualizadas
        const { error: deleteError } = await supabase
          .from('aulas')
          .delete()
          .eq('disciplina_id', disciplinaId);

        if (deleteError) {
          console.error(`[ERROR] Erro ao limpar aulas antigas:`, deleteError.message);
        }
      } else {
        console.log(`[INFO] Cadastrando nova disciplina: "${disc.disciplina}"...`);
        const { data: inserted, error: insertError } = await supabase
          .from('disciplinas')
          .insert({
            nome: disc.disciplina,
            professor: disc.professor,
            turma: disc.turma || '',
            periodo: disc.periodo || '',
            fase: disc.fase,
            horario: disc.horario,
            sala: disc.sala,
            modalidade: disc.modalidade_disciplina,
            creditos: disc.creditos,
            professor_email: disc.professor_email
          })
          .select('id')
          .single();

        if (insertError) {
          console.error(`[ERROR] Erro ao cadastrar disciplina "${disc.disciplina}":`, insertError.message);
          continue;
        }
        disciplinaId = inserted.id;
      }

      // 2. Inserir as aulas/conteúdo programático se houver
      if (disc.conteudo_programatico && disc.conteudo_programatico.length > 0) {
        const aulasToInsert = disc.conteudo_programatico.map(item => {
          let formattedDate = null;
          if (item.data) {
            const parts = item.data.split('/');
            if (parts.length === 3) {
              formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`; // Formato ISO YYYY-MM-DD para o tipo DATE
            }
          }

          return {
            disciplina_id: disciplinaId,
            numero: item.numero,
            data: formattedDate,
            dia_da_semana: getDiaDaSemana(item.data),
            modalidade: getModalidade(item.texto_original),
            tipo: getTipoAtividade(item.descricao || item.texto_original),
            descricao: item.descricao || '',
            texto_original: item.texto_original || ''
          };
        });

        const { error: aulasError } = await supabase
          .from('aulas')
          .insert(aulasToInsert);

        if (aulasError) {
          console.error(`[ERROR] Erro ao inserir aulas para "${disc.disciplina}":`, aulasError.message);
        } else {
          console.log(`[OK] ${aulasToInsert.length} aulas salvas para "${disc.disciplina}".`);
          totalInserido += aulasToInsert.length;
        }
      } else {
        console.log(`[INFO] Nenhuma aula encontrada para "${disc.disciplina}".`);
      }

    } catch (err) {
      console.error(`[ERROR] Erro inesperado ao salvar no Supabase para "${disc.disciplina}":`, err.message);
    }
  }

  console.log(`\n[OK] Sincronização com o Supabase concluída! Total de aulas processadas: ${totalInserido}`);
}

