/**
 * Scrapes discipline schedules (Disciplinas / Horários) from the SATC portal.
 * @param {import('playwright').Page} page
 */
export async function scrapeHorarios(page) {
  console.log('[INFO] Acessando menu Disciplinas / Horários...');
  
  // Navigate directly to the schedules page URL
  await page.goto('https://www1.satc.edu.br/portais/alunos/index.php/disciplinas/disciplinas_horarios', {
    waitUntil: 'networkidle',
    timeout: 45000
  });

  await page.waitForSelector('table.table', { state: 'visible', timeout: 30000 });

  // Extract page metadata and table rows
  const scrapedData = await page.evaluate(() => {
    const pageText = document.body.innerText;
    const semestreMatch = pageText.match(/Semestre:\s*(\S+)/i);
    const semestre = semestreMatch ? semestreMatch[1].trim() : null;

    const table = document.querySelector('table.table');
    if (!table) return { semestre, items: [] };

    const items = [];
    const rows = Array.from(table.rows);

    // Skip row 0 (headers) and last row (totals)
    for (let i = 1; i < rows.length - 1; i++) {
      const cells = Array.from(rows[i].cells);
      if (cells.length < 5) continue;

      const fase = cells[0].innerText.trim();
      const modalidade = cells[2].innerText.trim();
      const turma = cells[3].innerText.trim();
      const creditos = cells[4].innerText.trim();

      // Parse cell 1 (Disciplina, Horário, Sala)
      const cell1 = cells[1];
      const infoEl = cell1.querySelector('.info');
      const fullDiscText = infoEl ? infoEl.innerText.trim() : '';
      
      let codigo = null;
      let nome = fullDiscText;
      const codeMatch = fullDiscText.match(/^([A-Z0-9\-_]+)\s*-\s*(.+)$/i);
      if (codeMatch) {
        codigo = codeMatch[1].trim();
        nome = codeMatch[2].trim();
      }

      // Parse schedule (Horário)
      let horario = '';
      const divs = Array.from(cell1.querySelectorAll('div'));
      const horarioDiv = divs.find(div => div.innerText.includes('Horário:'));
      if (horarioDiv) {
        horario = horarioDiv.innerText.replace('Horário:', '').trim();
      }

      // Parse room (Sala)
      let sala = '';
      const salaDiv = divs.find(div => div.innerText.includes('Sala:'));
      if (salaDiv) {
        sala = salaDiv.innerText.replace('Sala:', '').trim();
      }

      items.push({
        fase,
        codigo,
        nome,
        horario,
        sala,
        modalidade,
        turma,
        creditos,
        semestre
      });
    }

    return { semestre, items };
  });

  console.log(`[OK] Extraídas ${scrapedData.items.length} disciplinas com horários do semestre ${scrapedData.semestre}.`);
  return scrapedData.items;
}
