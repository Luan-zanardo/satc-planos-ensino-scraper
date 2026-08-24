import { parseConteudoItem } from './parser.js';

/**
 * Tries to find the next page pagination button if it exists and is active.
 * @param {import('playwright').Page} page
 */
async function getNextPageButton(page) {
  const selectors = [
    'ul.pagination li.next a',
    'ul.pagination a[aria-label="Next"]',
    'button:has-text("Próximo")',
    'a:has-text("Próximo")',
    'button:has-text("Próxima")',
    'a:has-text("Próxima")',
    'a.page-link:has-text("›")',
    '.pagination-next a'
  ];

  for (const selector of selectors) {
    const loc = page.locator(selector);
    if (await loc.count() > 0 && await loc.first().isVisible() && await loc.first().isEnabled()) {
      const parent = loc.first().locator('xpath=..');
      const parentClass = await parent.count() > 0 ? (await parent.getAttribute('class') || '') : '';
      const selfClass = await loc.first().getAttribute('class') || '';
      if (!parentClass.includes('disabled') && !selfClass.includes('disabled')) {
        return loc.first();
      }
    }
  }
  return null;
}

/**
 * Extracts list of disciplines on the current page.
 * @param {import('playwright').Page} page
 */
async function extractDisciplinesOnCurrentPage(page) {
  // We execute DOM-level parsing to extract both table metadata (associated headers) and row content
  const results = await page.evaluate(() => {
    const list = [];
    const tables = Array.from(document.querySelectorAll('table.table2018'));

    tables.forEach((table, tIdx) => {
      // Find table columns using headers
      const ths = Array.from(table.querySelectorAll('th')).map(th => th.innerText.trim().toLowerCase());
      
      const disciplinaIdx = ths.findIndex(h => h.includes('disciplina') || h.includes('nome')) !== -1 
        ? ths.findIndex(h => h.includes('disciplina') || h.includes('nome')) 
        : 0;
      
      const actionIdx = ths.findIndex(h => h.includes('visualizar') || h.includes('ação') || h.includes('ações')) !== -1 
        ? ths.findIndex(h => h.includes('visualizar') || h.includes('ação') || h.includes('ações')) 
        : ths.length - 1;

      // Find the nearest preceding heading containing "Curso:" (either sibling or parent sibling)
      let prev = table.previousElementSibling;
      let headerText = '';
      while (prev) {
        if (prev.innerText && prev.innerText.includes('Curso:')) {
          headerText = prev.innerText;
          break;
        }
        prev = prev.previousElementSibling;
      }
      
      if (!headerText && table.parentElement) {
        let pPrev = table.parentElement.previousElementSibling;
        while (pPrev) {
          if (pPrev.innerText && pPrev.innerText.includes('Curso:')) {
            headerText = pPrev.innerText;
            break;
          }
          pPrev = pPrev.previousElementSibling;
        }
      }

      // Parse metadata from heading
      // Example: "Curso: DISCIPLINAS EAD   Turma: 3ª Fase   Semestre: 20262"
      const cursoMatch = headerText.match(/Curso:\s*(.*?)(?=\s*Turma:|$)/i);
      const turmaMatch = headerText.match(/Turma:\s*(.*?)(?=\s*Semestre:|$)/i);
      const semestreMatch = headerText.match(/Semestre:\s*(.*)$/i);

      const parsedPeriodo = semestreMatch ? semestreMatch[1].trim() : null;
      const parsedTurma = turmaMatch ? turmaMatch[1].trim() : null;

      // Loop through table rows
      const rows = Array.from(table.querySelectorAll('tbody tr'));
      rows.forEach((row, rIdx) => {
        const cells = Array.from(row.querySelectorAll('td'));
        if (cells.length === 0) return;

        let disciplina = cells[disciplinaIdx] ? cells[disciplinaIdx].innerText.trim() : '';
        let codigo = null;

        // Parse code from name if formatted like "COD - Subject Name"
        if (disciplina) {
          const codeMatch = disciplina.match(/^([A-Z0-9\-_]+)\s*-\s*(.+)$/i);
          if (codeMatch) {
            codigo = codeMatch[1].trim();
            disciplina = codeMatch[2].trim();
          }
        }

        // Action cell check
        const actionCell = cells[actionIdx] || cells[cells.length - 1];
        const hasButton = actionCell && actionCell.querySelector('a, button') !== null;

        if (disciplina && hasButton) {
          list.push({
            disciplina,
            codigo,
            professor: null, // Will extract in details page
            turma: parsedTurma,
            periodo: parsedPeriodo,
            tableIndex: tIdx,
            rowIndex: rIdx
          });
        }
      });
    });

    return list;
  });

  // Map DOM coordinate objects back to Playwright handles
  const mapped = [];
  for (const item of results) {
    const tableLoc = page.locator('table.table2018').nth(item.tableIndex);
    const rowLoc = tableLoc.locator('tbody tr').nth(item.rowIndex);
    
    // Find headers of this specific table to isolate the action cell
    const ths = await tableLoc.locator('th').all();
    const headers = [];
    for (const th of ths) {
      headers.push((await th.innerText()).trim().toLowerCase());
    }
    const actionIdx = headers.findIndex(h => h.includes('visualizar') || h.includes('ação') || h.includes('ações')) !== -1 
      ? headers.findIndex(h => h.includes('visualizar') || h.includes('ação') || h.includes('ações')) 
      : headers.length - 1;

    const cellLoc = rowLoc.locator('td').nth(actionIdx);
    const buttonLoc = cellLoc.locator('a, button').first();

    mapped.push({
      ...item,
      element: buttonLoc
    });
  }

  return mapped;
}

/**
 * Extracts teaching plan details from the detail page.
 * @param {import('playwright').Page} page
 */
async function extractProgrammaticContent(page) {
  // Wait for "CONTEÚDO PROGRAMÁTICO" heading to be visible
  console.log('[INFO] Localizando CONTEÚDO PROGRAMÁTICO...');
  await page.waitForSelector('text=/CONTEÚDO PROGRAMÁTICO/i', { state: 'visible', timeout: 20000 });

  // 1. Extract Professor name if present
  let professor = null;
  try {
    professor = await page.evaluate(() => {
      const bodyText = document.body.innerText;
      const profRegex = /(?:Professor|Docente|Prof(?:\(a\))?\.*?):\s*([^\n\r]+)/i;
      const match = bodyText.match(profRegex);
      return match ? match[1].trim() : null;
    });
  } catch (e) {
    // Ignore
  }

  // 2. Extract raw content lines
  const rawLines = await page.evaluate(() => {
    // Find heading element
    const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6, div, span, p, td, th')).find(el => {
      const txt = (el.innerText || el.textContent || '').trim().toUpperCase();
      return txt === 'CONTEÚDO PROGRAMÁTICO' || txt.includes('CONTEÚDO PROGRAMÁTICO');
    });

    if (!heading) return null;

    // Try sibling/descendant traversal
    const parent = heading.parentElement;
    if (parent) {
      const listItems = Array.from(parent.querySelectorAll('li, tr, div, p, span')).filter(el => {
        const txt = (el.innerText || el.textContent || '').trim();
        // Must start with a digit, have reasonable length, and not contain raw newlines (e.g. calendar block)
        return /^\d+[\s\.\-]+/.test(txt) && txt.length > 5 && !txt.includes('\n');
      });
      if (listItems.length > 0) {
        return listItems.map(el => el.innerText.trim());
      }
    }

    // Fallback: Split page text lines
    const bodyText = document.body.innerText;
    const index = bodyText.toUpperCase().indexOf('CONTEÚDO PROGRAMÁTICO');
    if (index !== -1) {
      const after = bodyText.slice(index + 'CONTEÚDO PROGRAMÁTICO'.length);
      const lines = after.split('\n').map(l => l.trim()).filter(Boolean);
      const list = [];
      for (const line of lines) {
        if (/^\s*\d+[\s\.\-]+/.test(line) && line.length > 5 && !line.includes('\n')) {
          // Avoid matching sequences of plain digits/punctuation (like calendar blocks)
          if (/^\d+\s*$/.test(line.replace(/[\s\.\-\/]/g, ''))) continue;
          list.push(line);
        } else {
          const upper = line.toUpperCase();
          if (list.length > 0 && (
            upper.includes('BIBLIOGRAFIA') || 
            upper.includes('AVALIAÇÃO') || 
            upper.includes('METODOLOGIA') || 
            upper.includes('PROCEDIMENTOS') || 
            upper.includes('EMENTA') ||
            upper.includes('OBJETIVOS')
          )) {
            break;
          }
        }
      }
      return list;
    }

    return [];
  });

  if (!rawLines || rawLines.length === 0) {
    throw new Error('Não foi possível localizar itens de CONTEÚDO PROGRAMÁTICO na página.');
  }

  // Parse lines into structured objects
  const parsedItems = rawLines.map(line => parseConteudoItem(line));

  return {
    professor,
    conteudo_programatico: parsedItems
  };
}

/**
 * Resolves list page state and returns to list.
 * @param {import('playwright').Page} page
 * @param {string} originalUrl
 */
async function goBackToList(page, originalUrl) {
  if (page.url() !== originalUrl) {
    console.log('[INFO] URL mudou. Retornando...');
    await page.goBack().catch(() => {});
    await page.waitForLoadState('networkidle').catch(() => {});
  }

  const isListVisible = await page.locator('text=/Visualizar/i').first().isVisible().catch(() => false);
  if (!isListVisible) {
    console.log('[INFO] Lista não visível. Clicando no menu "Planos de ensino"...');
    await page.locator('a.i-planos').first().evaluate(el => el.click()).catch(() => {});
    await page.waitForLoadState('networkidle').catch(() => {});
  }

  // Wait for list elements to render
  await page.waitForSelector('text=/Visualizar/i', { state: 'visible', timeout: 15000 }).catch(() => {});
}

/**
 * Scrapes all teaching plans.
 * @param {import('playwright').Page} page
 */
export async function scrapePlanos(page) {
  console.log('[INFO] Acessando menu Planos de Ensino...');
  const menuLink = page.locator('a.i-planos').first();
  await menuLink.evaluate(el => el.click());
  await page.waitForLoadState('networkidle');
  await page.waitForSelector('text=/Visualizar/i', { state: 'visible', timeout: 30000 });

  const originalUrl = page.url();
  const allResults = [];
  const seenKeys = new Set();
  
  let pageNum = 1;
  let hasNext = true;

  while (hasNext) {
    console.log(`[INFO] Analisando página ${pageNum}...`);
    const currentDisciplines = await extractDisciplinesOnCurrentPage(page);
    console.log(`[INFO] Disciplinas encontradas nesta página: ${currentDisciplines.length}`);

    // Loop through current page disciplines using index-coordinate navigation
    for (let i = 0; i < currentDisciplines.length; i++) {
      // Re-fetch current disciplines list to avoid stale selectors
      const freshDisciplines = await extractDisciplinesOnCurrentPage(page);
      if (i >= freshDisciplines.length) {
        console.log(`[WARNING] Índice ${i} fora do limite após recarregamento.`);
        continue;
      }

      const disc = freshDisciplines[i];
      const key = `${disc.disciplina}-${disc.codigo || ''}-${disc.turma || ''}`;
      if (seenKeys.has(key)) {
        continue; // Skip duplicates
      }
      seenKeys.add(key);

      console.log(`\n[INFO] ${allResults.length + 1}/${currentDisciplines.length} - Abrindo: ${disc.disciplina} (Turma: ${disc.turma || 'Sem turma'})`);

      try {
        // Setup listener for popup / new tab
        const popupPromise = page.context().waitForEvent('page', { timeout: 3500 }).catch(() => null);
        
        // Click the Visualize button (with fallback for overlays)
        await disc.element.click({ force: true }).catch(async () => {
          await disc.element.evaluate(el => el.click());
        });

        const popup = await popupPromise;
        let details = { professor: null, conteudo_programatico: [] };

        if (popup) {
          console.log('[INFO] Detalhes abertos em nova aba.');
          await popup.waitForLoadState('networkidle');
          details = await extractProgrammaticContent(popup);
          await popup.close();
        } else {
          console.log('[INFO] Detalhes abertos na mesma aba/modal.');
          await page.waitForLoadState('networkidle');
          details = await extractProgrammaticContent(page);
          
          // Return to list view
          await goBackToList(page, originalUrl);
        }

        console.log(`[OK] Conteúdo extraído: ${details.conteudo_programatico.length} itens.`);
        allResults.push({
          disciplina: disc.disciplina,
          codigo: disc.codigo,
          professor: details.professor || disc.professor,
          turma: disc.turma,
          periodo: disc.periodo,
          conteudo_programatico: details.conteudo_programatico
        });

      } catch (err) {
        console.error(`[ERROR] Erro ao extrair disciplina "${disc.disciplina}": ${err.message}`);
        
        // Add partial results with error trace
        allResults.push({
          disciplina: disc.disciplina,
          codigo: disc.codigo,
          professor: disc.professor,
          turma: disc.turma,
          periodo: disc.periodo,
          conteudo_programatico: [],
          error: err.message
        });

        // Recover navigation
        await goBackToList(page, originalUrl).catch(() => {});
      }
    }

    // Check for next page
    const nextBtn = await getNextPageButton(page);
    if (nextBtn) {
      console.log('[INFO] Próxima página de disciplinas encontrada. Clicando...');
      await nextBtn.click();
      await page.waitForLoadState('networkidle');
      await page.waitForSelector('text=/Visualizar/i', { state: 'visible', timeout: 15000 }).catch(() => {});
      pageNum++;
    } else {
      hasNext = false;
    }
  }

  return allResults;
}
