import { expect, test, type Page } from '@playwright/test';
import { PASSWORD, deleteAccount, signUp, stubExternal, uniqueEmail } from './helpers';

/**
 * Fluxo completo com duas sessões independentes:
 * motorista cria a van → responsável cadastra o filho → ausência em tempo real → viagem de ida (embarque, entrega, fim).
 */
test('motorista e responsável: cadastro, ausência em tempo real e viagem completa', async ({ browser }) => {
  const driverCtx = await browser.newContext();
  const guardianCtx = await browser.newContext();
  await stubExternal(driverCtx);
  await stubExternal(guardianCtx);
  const driver = await driverCtx.newPage();
  const guardian = await guardianCtx.newPage();
  const driverEmail = uniqueEmail('driver');
  const guardianEmail = uniqueEmail('guardian');

  try {
    // ---------- motorista cria a van ----------
    await signUp(driver, 'driver', 'Motorista E2E', driverEmail);
    await driver.getByLabel('Nome da van').fill('Van E2E');
    await driver.getByRole('button', { name: 'Criar van' }).click();
    await expect(driver.getByText('Van E2E')).toBeVisible();
    const codeText = await driver.getByLabel(/Código de convite:/).getAttribute('aria-label');
    const vanCode = /:\s*([0-9a-f]{8})/.exec(codeText ?? '')?.[1];
    expect(vanCode, 'código de convite da van').toBeTruthy();

    // ---------- responsável cadastra o filho e vincula à van ----------
    await signUp(guardian, 'guardian', 'Responsável E2E', guardianEmail);
    await guardian.getByRole('button', { name: 'Adicionar filho' }).click();
    await guardian.getByLabel('Nome do filho(a)').fill('Ana E2E');
    await guardian.getByLabel('Rua, número, bairro, cidade').fill('Avenida Paulista 1000');
    await guardian.getByRole('button', { name: 'Buscar endereço' }).first().click();
    await expect(guardian.getByText(/✓ Avenida Paulista/)).toBeVisible(); // resultado único: escolhido sozinho
    await guardian.getByLabel('Nome da escola').fill('Escola E2E');
    await guardian.getByLabel('Endereço da escola').fill('Avenida Paulista 2000');
    await guardian.getByRole('button', { name: 'Buscar endereço' }).click();
    await expect(guardian.getByText(/✓ Avenida Paulista/)).toHaveCount(2);
    // todos os dias da semana (o teste roda em qualquer dia)
    await guardian.getByRole('button', { name: 'Dom' }).click();
    await guardian.getByRole('button', { name: 'Sáb' }).click();
    await guardian.getByLabel('Código de convite ou ID do motorista').fill(vanCode!);
    await guardian.getByRole('button', { name: 'Salvar' }).click();
    await expect(guardian.getByText('Hoje: ida vai · volta vai')).toBeVisible();

    // ---------- "não vai hoje" chega ao motorista em tempo real ----------
    await driver.reload();
    await expect(driver.getByText('Alunos da van (1)')).toBeVisible();
    await expect(driver.getByLabel('Ana E2E hoje: ida vai, volta vai')).toBeVisible();
    await guardian.getByRole('button', { name: 'Meu filho não vai hoje' }).click();
    await expect(guardian.getByText(/ida não vai · volta não vai/)).toBeVisible();
    await expect(driver.getByLabel('Ana E2E hoje: ida não vai, volta não vai')).toBeVisible(); // realtime, sem recarregar
    await guardian.getByRole('button', { name: 'Voltar à rotina' }).click();
    await expect(driver.getByLabel('Ana E2E hoje: ida vai, volta vai')).toBeVisible();

    // ---------- viagem de ida ----------
    await driver.getByRole('button', { name: 'Iniciar viagem' }).first().click();
    await expect(driver.getByText('Buscar em casa (1)')).toBeVisible();
    await guardian.getByRole('button', { name: 'Abrir Ana E2E' }).click();
    await expect(guardian.getByText(/Van a caminho da sua casa/)).toBeVisible();

    await driver.getByRole('button', { name: 'Ana E2E embarcou' }).click();
    await expect(guardian.getByText(/Seu filho foi buscado às .* a caminho da escola/)).toBeVisible();

    await driver.getByRole('button', { name: 'Ana E2E entregue' }).click();
    await expect(guardian.getByText(/Seu filho chegou na escola às/)).toBeVisible();

    await driver.getByRole('button', { name: 'Finalizar viagem' }).click();
    await expect(driver).toHaveURL(/\/driver$/);
    await expect(driver.getByText('Viagem concluída ✓')).toBeVisible();

    // ---------- horários reais: resumo para o motorista e histórico para o responsável ----------
    await driver.getByRole('button', { name: /Ver resumo da viagem/ }).first().click();
    await expect(driver.getByLabel('1 entregue(s), 0 ausência(s)')).toBeVisible();
    await expect(driver.getByText(/Embarque: \d{2}:\d{2} · Entrega: \d{2}:\d{2}/)).toBeVisible();
    await driver.goBack();
    await guardian.reload(); // continua na tela do filho
    await guardian.getByRole('button', { name: /Histórico recente/ }).click();
    await expect(guardian.getByText(/buscado \d{2}:\d{2} → escola \d{2}:\d{2}/)).toBeVisible();

    // ---------- preferências de aviso persistem ----------
    await guardian.goto('/guardian/settings');
    const nearSwitch = guardian.getByRole('switch', { name: 'Receber aviso: Van chegando' });
    await expect(nearSwitch).toBeChecked();
    const saved = guardian.waitForResponse((r) => r.url().includes('notification_prefs') && r.request().method() !== 'GET');
    await nearSwitch.click();
    await expect(nearSwitch).not.toBeChecked();
    await saved; // só recarrega depois que o servidor gravou
    await guardian.reload();
    await expect(guardian.getByRole('switch', { name: 'Receber aviso: Van chegando' })).not.toBeChecked();

    // ---------- código da van pode ser regenerado ----------
    const before = /:\s*([0-9a-f]{8})/.exec((await driver.getByLabel(/Código de convite:/).getAttribute('aria-label')) ?? '')?.[1];
    driver.once('dialog', (d) => d.accept());
    await driver.getByRole('button', { name: 'Gerar novo código' }).click();
    await expect(driver.getByLabel(new RegExp(`Código de convite: (?!${before})[0-9a-f]{8}`))).toBeVisible();
  } finally {
    // limpeza: apaga as duas contas (e, em cascata, van, aluno e viagens)
    await cleanup(guardian);
    await cleanup(driver);
    await driverCtx.close();
    await guardianCtx.close();
  }
});

test('pedido por ID do motorista: pai envia, motorista aceita e o filho entra na van', async ({ browser }) => {
  const driverCtx = await browser.newContext();
  const guardianCtx = await browser.newContext();
  await stubExternal(driverCtx);
  await stubExternal(guardianCtx);
  const driver = await driverCtx.newPage();
  const guardian = await guardianCtx.newPage();
  try {
    await signUp(driver, 'driver', 'Motorista Pedido', uniqueEmail('driver'));
    await driver.getByLabel('Nome da van').fill('Van Pedido');
    await driver.getByRole('button', { name: 'Criar van' }).click();
    await expect(driver.getByText('Van Pedido')).toBeVisible();
    const idText = await driver.getByLabel(/Seu ID de motorista:/).getAttribute('aria-label');
    const driverId = /:\s*([0-9A-F]{6})/.exec(idText ?? '')?.[1];
    expect(driverId, 'ID do motorista').toBeTruthy();

    // o pai cadastra o filho SEM código e depois envia o pedido pela tela do filho
    await signUp(guardian, 'guardian', 'Responsável Pedido', uniqueEmail('guardian'));
    await guardian.getByRole('button', { name: 'Adicionar filho' }).click();
    await guardian.getByLabel('Nome do filho(a)').fill('Bia E2E');
    await guardian.getByLabel('Rua, número, bairro, cidade').fill('Avenida Paulista 1000');
    await guardian.getByRole('button', { name: 'Buscar endereço' }).first().click();
    await expect(guardian.getByText(/✓ Avenida Paulista/)).toBeVisible(); // resultado único: escolhido sozinho
    await guardian.getByLabel('Nome da escola').fill('Escola E2E');
    await guardian.getByLabel('Endereço da escola').fill('Avenida Paulista 2000');
    await guardian.getByRole('button', { name: 'Buscar endereço' }).click();
    await expect(guardian.getByText(/✓ Avenida Paulista/)).toHaveCount(2);
    await guardian.getByRole('button', { name: 'Salvar' }).click();
    await guardian.getByRole('button', { name: 'Abrir Bia E2E' }).click();
    await guardian.getByLabel('Código de convite ou ID do motorista').fill('FFFFFF');
    await guardian.getByRole('button', { name: 'Continuar' }).click();
    await expect(guardian.getByText(/ID de motorista não encontrado/)).toBeVisible();
    await guardian.getByLabel('Código de convite ou ID do motorista').fill(driverId!);
    await guardian.getByRole('button', { name: 'Continuar' }).click();
    await expect(guardian.getByText(/Aguardando o motorista/)).toBeVisible();

    // o motorista vê o pedido em tempo real e aceita
    await expect(driver.getByText('Pedidos para entrar (1)')).toBeVisible();
    await expect(driver.getByText('Bia E2E')).toBeVisible();
    await driver.getByRole('button', { name: 'Aceitar' }).click();
    await expect(driver.getByText('Alunos da van (1)')).toBeVisible();

    // o filho aparece vinculado do lado do pai, sem recarregar
    await expect(guardian.getByText('Colocar na van')).toBeHidden();
  } finally {
    await cleanup(guardian);
    await cleanup(driver);
    await driverCtx.close();
    await guardianCtx.close();
  }
});

async function cleanup(page: Page) {
  try {
    page.setDefaultTimeout(8_000); // a limpeza nunca deve esconder o erro original do teste
    await page.goto('/');
    await deleteAccount(page);
  } catch {
    // conta já inexistente ou página fechada: nada a limpar
  }
}

test('login com senha errada mostra erro na própria tela', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('ninguem@example.com');
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
});

test('cadastro exige aceitar os termos', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('Nome completo').fill('Fulano');
  await page.getByLabel('E-mail').fill(uniqueEmail('termos'));
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText(/aceite os Termos de Uso/)).toBeVisible();
  await expect(page).toHaveURL(/signup/);
});
