import dotenv from 'dotenv';
dotenv.config();

/**
 * Performs login on the SATC portal.
 * @param {import('playwright').Page} page
 * @param {string} username
 * @param {string} password
 */
export async function login(page, username, password) {
  if (!username || !password) {
    throw new Error('SATC_USERNAME ou SATC_PASSWORD não estão definidos no arquivo .env');
  }

  console.log('[INFO] Acessando portal SATC...');
  await page.goto('https://www1.satc.edu.br/portais/acesso/public/#/', { 
    waitUntil: 'networkidle',
    timeout: 60000 
  });

  console.log('[INFO] Aguardando campos de login carregarem...');
  await page.waitForSelector('#user1', { state: 'visible', timeout: 30000 });
  await page.waitForSelector('input[name="pass1"]', { state: 'visible', timeout: 30000 });

  console.log('[INFO] Preenchendo credenciais...');
  await page.locator('#user1').fill(username);
  await page.locator('input[name="pass1"]').fill(password);

  console.log('[INFO] Clicando no botão Acessar...');
  // Find the form that contains #user1 to ensure we click the correct Aluno button
  const form = page.locator('form').filter({ has: page.locator('#user1') });
  const submitButton = form.locator('button.btn-login');
  
  await submitButton.click();
  console.log('[INFO] Login submetido. Aguardando área autenticada...');

  // Wait for the authenticated area to load. The "Planos de ensino" menu is our indicator.
  const menuSelector = 'a.i-planos';
  await page.waitForSelector(menuSelector, { state: 'attached', timeout: 45000 });
  
  console.log('[OK] Login realizado e área autenticada carregada!');
}
