/**
 * Parses a program content line into a structured object.
 * Example input: "01. Aula presencial em 30/07/2026 - Recepção dos Calouros"
 *
 * @param {string} text - The line text to parse.
 * @returns {object} The structured item.
 */
export function parseConteudoItem(text) {
  if (!text || typeof text !== 'string') {
    return {
      numero: null,
      data: null,
      descricao: null,
      texto_original: String(text || '')
    };
  }

  const trimmed = text.trim();

  // Extract number at the beginning (e.g. "01.", "1.", etc.)
  const numMatch = trimmed.match(/^\s*(\d+)/);
  const numero = numMatch ? parseInt(numMatch[1], 10) : null;

  // Extract date (DD/MM/YYYY)
  const dateMatch = trimmed.match(/(\d{2}\/\d{2}\/\d{4})/);
  const data = dateMatch ? dateMatch[1] : null;

  // Extract description
  let descricao = '';
  if (data) {
    // Find where the date ends in the text
    const dateIndex = trimmed.indexOf(data);
    const afterDate = trimmed.slice(dateIndex + data.length);
    // Match the first hyphen or separator after the date
    const hyphenMatch = afterDate.match(/^\s*-\s*(.*)$/);
    if (hyphenMatch) {
      descricao = hyphenMatch[1].trim();
    } else {
      descricao = afterDate.trim();
    }
  } else {
    // If no date, we can remove the leading number and dots/spaces/hyphens
    let withoutNumber = trimmed;
    if (numMatch) {
      withoutNumber = trimmed.slice(numMatch[0].length).replace(/^[\s\.\-]+/, '');
    }
    descricao = withoutNumber.trim();
  }

  return {
    numero,
    data,
    descricao: descricao || null,
    texto_original: trimmed
  };
}
