import { expect, type BrowserContext, type Page } from '@playwright/test';

export const PASSWORD = 'E2e-Senha-123!';

/** Serviços externos viram respostas fixas: o teste não depende de internet nem de limites de uso públicos. */
export async function stubExternal(context: BrowserContext) {
  await context.route(/nominatim\.openstreetmap\.org\/search/, (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: [{ lat: '-23.5614', lon: '-46.6559', display_name: 'Avenida Paulista, 1000, Bela Vista, São Paulo, Brasil' }],
    }));
  await context.route(/router\.project-osrm\.org/, (route) => route.abort()); // força a rota de contingência local
  await context.route(/(tile\.openstreetmap\.org|unpkg\.com)/, (route) => route.abort());
}

/** Cria a conta pela tela de cadastro e espera cair na tela do perfil. */
export async function signUp(page: Page, role: 'driver' | 'guardian', name: string, email: string) {
  await page.goto('/signup');
  await page.getByRole('button', { name: role === 'driver' ? 'Sou motorista' : 'Sou pai/mãe' }).click();
  await page.getByLabel('Nome completo').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}`));
  // onboarding de primeiro acesso
  await page.getByRole('button', { name: 'Pular' }).click();
}

/** Exclui a conta logada (Configurações → Excluir minha conta), deixando o ambiente limpo. */
export async function deleteAccount(page: Page) {
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Excluir minha conta' }).click();
  await expect(page).toHaveURL(/login/);
}

export const uniqueEmail = (who: string) => `e2e.${Date.now()}.${who}@example.com`;
