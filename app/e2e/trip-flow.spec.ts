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
    const codeText = await driver.getByText(/Código de convite para os pais:/).textContent();
    const vanCode = /:\s*([0-9a-f]{8})/.exec(codeText ?? '')?.[1];
    expect(vanCode, 'código de convite da van').toBeTruthy();

    // ---------- responsável cadastra o filho e vincula à van ----------
    await signUp(guardian, 'guardian', 'Responsável E2E', guardianEmail);
    await guardian.getByRole('button', { name: '+ Adicionar filho' }).click();
    await guardian.getByLabel('Nome do filho(a)').fill('Ana E2E');
    await guardian.getByLabel('Rua, número, bairro, cidade').fill('Avenida Paulista 1000');
    await guardian.getByRole('button', { name: 'Buscar endereço' }).first().click();
    await guardian.getByRole('button', { name: /Usar o endereço Avenida Paulista/ }).click();
    await guardian.getByLabel('Nome da escola').fill('Escola E2E');
    await guardian.getByLabel('Endereço da escola').fill('Avenida Paulista 2000');
    await guardian.getByRole('button', { name: 'Buscar endereço' }).nth(1).click();
    await guardian.getByRole('button', { name: /Usar o endereço Avenida Paulista/ }).click();
    // todos os dias da semana (o teste roda em qualquer dia)
    await guardian.getByRole('button', { name: 'Dom' }).click();
    await guardian.getByRole('button', { name: 'Sáb' }).click();
    await guardian.getByLabel('Código do motorista (opcional agora)').fill(vanCode!);
    await guardian.getByRole('button', { name: 'Salvar' }).click();
    await expect(guardian.getByText('Hoje: ida vai · volta vai')).toBeVisible();

    // ---------- "não vai hoje" chega ao motorista em tempo real ----------
    await driver.reload();
    await expect(driver.getByText('Alunos da van (1)')).toBeVisible();
    await expect(driver.getByText('Hoje: ida ✅ · volta ✅')).toBeVisible();
    await guardian.getByRole('button', { name: 'Meu filho não vai hoje' }).click();
    await expect(guardian.getByText(/ida não vai · volta não vai/)).toBeVisible();
    await expect(driver.getByText('Hoje: ida ❌ · volta ❌')).toBeVisible(); // realtime, sem recarregar
    await guardian.getByRole('button', { name: 'Voltar à rotina' }).click();
    await expect(driver.getByText('Hoje: ida ✅ · volta ✅')).toBeVisible();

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
    await expect(driver.getByText('✅ 1 entregue(s) · ✖ 0 ausência(s)')).toBeVisible();
    await expect(driver.getByText(/Embarque: \d{2}:\d{2} · Entrega: \d{2}:\d{2}/)).toBeVisible();
    await driver.goBack();
    await guardian.reload(); // continua na tela do filho
    await expect(guardian.getByText(/buscado \d{2}:\d{2} → escola \d{2}:\d{2}/)).toBeVisible();

    // ---------- preferências de aviso persistem ----------
    await guardian.goto('/guardian/settings');
    const nearSwitch = guardian.getByRole('switch', { name: 'Receber aviso: Van chegando' });
    await expect(nearSwitch).toBeChecked();
    await nearSwitch.click();
    await expect(nearSwitch).not.toBeChecked();
    await guardian.reload();
    await expect(guardian.getByRole('switch', { name: 'Receber aviso: Van chegando' })).not.toBeChecked();

    // ---------- código da van pode ser regenerado ----------
    const before = /:\s*([0-9a-f]{8})/.exec((await driver.getByText(/Código de convite para os pais:/).textContent()) ?? '')?.[1];
    driver.once('dialog', (d) => d.accept());
    await driver.getByRole('button', { name: 'Gerar novo código' }).click();
    await expect(driver.getByText(new RegExp(`Código de convite para os pais: (?!${before})[0-9a-f]{8}`))).toBeVisible();
  } finally {
    // limpeza: apaga as duas contas (e, em cascata, van, aluno e viagens)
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
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
});

test('cadastro exige aceitar os termos', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('Nome completo').fill('Fulano');
  await page.getByLabel('E-mail').fill(uniqueEmail('termos'));
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText(/aceite os Termos de Uso/)).toBeVisible();
  await expect(page).toHaveURL(/signup/);
});
