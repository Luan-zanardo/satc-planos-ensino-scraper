/**
 * Scrapes virtual classes (Aulas Virtuais) from the SATC portal to find professors and their emails.
 * @param {import('playwright').Page} page
 */
export async function scrapeAulasVirtuais(page) {
  console.log('[INFO] Acessando menu Aulas Virtuais...');
  
  // Navigate directly to the Aulas Virtuais page URL
  await page.goto('https://www1.satc.edu.br/portais/alunos/index.php/conteudos/lista_aulas_virtuais', {
    waitUntil: 'networkidle',
    timeout: 45000
  });

  // Wait for the elements to be visible
  await page.waitForSelector('h3.txtBold', { state: 'visible', timeout: 30000 });

  const scrapedData = await page.evaluate(() => {
    function getSemestre(element) {
      let prev = element.previousElementSibling;
      while (prev) {
        const txt = (prev.innerText || '').trim();
        if (txt.includes('› Aulas Virtuais')) {
          const match = txt.match(/(\d{5})\s*›/);
          if (match) return match[1];
        }
        prev = prev.previousElementSibling;
      }
      if (element.parentElement) {
        let parentPrev = element.parentElement.previousElementSibling;
        while (parentPrev) {
          const txt = (parentPrev.innerText || '').trim();
          if (txt.includes('› Aulas Virtuais')) {
            const match = txt.match(/(\d{5})\s*›/);
            if (match) return match[1];
          }
          parentPrev = parentPrev.previousElementSibling;
        }
        return getSemestre(element.parentElement);
      }
      return null;
    }

    const results = [];
    const blocks = Array.from(document.querySelectorAll('h3.txtBold')).map(h3 => h3.parentElement);

    blocks.forEach(block => {
      const h3 = block.querySelector('h3.txtBold');
      const p = block.querySelector('p');
      if (!h3 || !p) return;

      const emailI = p.querySelector('i');
      if (!emailI || !emailI.innerText.includes('@')) return;

      const rawEmail = emailI.innerText.trim();
      const email = rawEmail.replace(/[\(\)]/g, '').trim();

      const pClone = p.cloneNode(true);
      const iTag = pClone.querySelector('i');
      if (iTag) iTag.remove();
      const professor = pClone.innerText.trim();

      const disciplina = h3.innerText.trim();
      const semestre = getSemestre(block);

      results.push({
        disciplina,
        professor,
        email,
        semestre
      });
    });

    return results;
  });

  console.log(`[OK] Extraídas ${scrapedData.length} disciplinas com professores e e-mails.`);
  return scrapedData;
}
