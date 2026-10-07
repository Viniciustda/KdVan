import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Field } from '../ui/Field';
import { ScreenState } from '../ui/ScreenState';

describe('Button', () => {
  it('chama onPress e expõe papel de botão', () => {
    const onPress = vi.fn();
    render(<Button title="Salvar" onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('não dispara enquanto carrega ou desabilitado', () => {
    const onPress = vi.fn();
    const { rerender } = render(<Button title="Enviar" loading onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    rerender(<Button title="Enviar" disabled onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('marca o estado desabilitado para leitores de tela', () => {
    render(<Button title="Enviar" disabled />);
    expect(screen.getByRole('button', { name: 'Enviar' }).getAttribute('aria-disabled')).toBe('true');
  });
});

describe('Chip', () => {
  it('dispara o toque e mostra o rótulo', () => {
    const onPress = vi.fn();
    render(<Chip label="Seg" selected onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Seg' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('usa accessibilityLabel quando informado', () => {
    render(<Chip label="Ida" accessibilityLabel="Segunda, ida: vai" />);
    expect(screen.getByRole('button', { name: 'Segunda, ida: vai' })).toBeTruthy();
  });
});

describe('Field', () => {
  it('liga o rótulo ao campo e mostra o erro', () => {
    render(<Field label="E-mail" placeholder="voce@email.com" error="Informe um e-mail válido." />);
    expect(screen.getByLabelText('E-mail')).toBeTruthy();
    expect(screen.getByText('Informe um e-mail válido.')).toBeTruthy();
  });

  it('mostra a dica quando não há erro', () => {
    render(<Field label="Senha" hint="Mínimo de 8 caracteres" />);
    expect(screen.getByText('Mínimo de 8 caracteres')).toBeTruthy();
  });

  it('propaga o texto digitado', () => {
    const onChangeText = vi.fn();
    render(<Field label="Nome" onChangeText={onChangeText} />);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Bia' } });
    expect(onChangeText).toHaveBeenCalledWith('Bia');
  });
});

describe('ScreenState', () => {
  it('erro: mostra a mensagem e permite tentar de novo', () => {
    const onRetry = vi.fn();
    render(<ScreenState kind="error" message="Sem conexão com a internet." onRetry={onRetry} />);
    expect(screen.getByText('Sem conexão com a internet.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('vazio: título padrão e sem botão de repetir', () => {
    render(<ScreenState kind="empty" message="Cadastre um aluno." />);
    expect(screen.getByText('Nada por aqui ainda')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('carregando: indica progresso para leitores de tela', () => {
    render(<ScreenState kind="loading" count={2} />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });
});

describe('Card', () => {
  it('renderiza o conteúdo', () => {
    render(<Card tone="danger"><span>conteúdo</span></Card>);
    expect(screen.getByText('conteúdo')).toBeTruthy();
  });
});

describe('Disclosure', () => {
  it('esconde o conteúdo até ser aberto', async () => {
    const { Disclosure } = await import('../ui/Disclosure');
    render(<Disclosure title="Gerenciar"><span>dentro</span></Disclosure>);
    expect(screen.queryByText('dentro')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Gerenciar' }));
    expect(screen.getByText('dentro')).toBeTruthy();
  });
});

describe('ListRow e Pill', () => {
  it('linha tocável chama onPress; selo mostra o texto', async () => {
    const { ListRow } = await import('../ui/ListRow');
    const { Pill } = await import('../ui/Pill');
    const onPress = vi.fn();
    render(<><ListRow title="Ter, 06/10" subtitle="Ida" onPress={onPress} accessibilityLabel="Ver resumo" /><Pill label="Vai hoje" tone="ok" /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Ver resumo' }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText('Vai hoje')).toBeTruthy();
  });
});
