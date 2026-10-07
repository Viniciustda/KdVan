import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Schedule, Student } from '../../lib/types';
import { ChildCard, type ChildRow } from '../guardian/ChildCard';

const student: Student = {
  id: 's1', guardian_id: 'g', van_id: 'v', name: 'Ana', home_address: 'Rua Augusta, 1500', home_lat: 0, home_lng: 0,
  school_id: null, school_start: null, school_end: null,
};
const monday: Schedule = { id: '1', student_id: 's1', weekday: 1, to_school: true, to_home: true };
const DAY = '2026-10-05'; // segunda-feira

const row = (over: Partial<ChildRow> = {}): ChildRow => ({ student, schedules: [monday], overrides: [], closed: false, ...over });
const noop = () => {};

describe('ChildCard', () => {
  it('mostra a rotina de hoje e oferece "não vai hoje"', () => {
    const onToggle = vi.fn();
    render(<ChildCard row={row()} day={DAY} busy={false} onOpen={noop} onToggle={onToggle} onReset={noop} />);
    expect(screen.getByText('Hoje: ida vai · volta vai')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Meu filho não vai hoje' }));
    expect(onToggle).toHaveBeenCalled();
  });

  it('com exceção "não vai", oferece "vai hoje" e "voltar à rotina"', () => {
    const overrides = [
      { student_id: 's1', date: DAY, direction: 'to_school' as const, attending: false },
      { student_id: 's1', date: DAY, direction: 'to_home' as const, attending: false },
    ];
    const onReset = vi.fn();
    render(<ChildCard row={row({ overrides })} day={DAY} busy={false} onOpen={noop} onToggle={noop} onReset={onReset} />);
    expect(screen.getByText(/ida não vai · volta não vai \(alterado por você\)/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Meu filho vai hoje' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à rotina' }));
    expect(onReset).toHaveBeenCalled();
  });

  it('dia sem transporte: avisa e não oferece botões de presença', () => {
    render(<ChildCard row={row({ closed: true })} day={DAY} busy={false} onOpen={noop} onToggle={noop} onReset={noop} />);
    expect(screen.getByText('Hoje não há transporte')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Meu filho/ })).toBeNull();
  });

  it('sem rotina cadastrada informa isso', () => {
    render(<ChildCard row={row({ schedules: [] })} day={DAY} busy={false} onOpen={noop} onToggle={noop} onReset={noop} />);
    expect(screen.getByText('Hoje: sem rotina')).toBeTruthy();
  });

  it('sem van vinculada chama atenção e abrir o filho funciona', () => {
    const onOpen = vi.fn();
    render(<ChildCard row={row({ student: { ...student, van_id: null } })} day={DAY} busy={false} onOpen={onOpen} onToggle={noop} onReset={noop} />);
    expect(screen.getByText(/Sem van vinculada/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir Ana' }));
    expect(onOpen).toHaveBeenCalled();
  });
});

describe('ChildCard ao vivo', () => {
  const trip = (status: 'in_progress' | 'completed', direction: 'to_school' | 'to_home' = 'to_school') =>
    ({ id: `t-${direction}`, van_id: 'v', date: DAY, direction, status });
  const stop = (status: 'pending' | 'picked_up' | 'dropped_off', direction: 'to_school' | 'to_home' = 'to_school') => ({
    id: `s-${direction}`, trip_id: `t-${direction}`, student_id: 's1', position: 0, status, eta: null, completed_at: '2026-10-05T07:10:00',
    drop_position: null, dropoff_eta: null, picked_at: null, dropped_at: null, alt_label: null, alt_lat: null, alt_lng: null,
  });

  it('mostra a situação da viagem no lugar da rotina', () => {
    render(<ChildCard row={row({ trips: [trip('in_progress')], stops: [stop('pending')] })} day={DAY} busy={false} onOpen={noop} onToggle={noop} onReset={noop} />);
    expect(screen.getByText('Van a caminho')).toBeTruthy();
    expect(screen.queryByText(/Hoje: ida vai/)).toBeNull();
  });

  it('dia encerrado (ida e volta concluídas) não oferece mais o "não vai hoje"', () => {
    const trips = [trip('completed'), trip('completed', 'to_home')];
    const stops = [stop('dropped_off'), stop('dropped_off', 'to_home')];
    render(<ChildCard row={row({ trips, stops })} day={DAY} busy={false} onOpen={noop} onToggle={noop} onReset={noop} />);
    expect(screen.getByText(/Chegou em casa às/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Meu filho/ })).toBeNull();
  });
});
