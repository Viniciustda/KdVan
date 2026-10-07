import { etaText, formatTime } from './dates';
import type { Trip, TripStop } from './types';

export type LiveKind = 'coming' | 'waiting' | 'onboard' | 'arrived' | 'skipped' | 'unconfirmed' | 'absent';

/** Situação do filho numa viagem: texto completo (tela do filho) e curto (cartão da tela inicial). */
export type LiveStatus = { kind: LiveKind; text: string; short: string };

/** A viagem que importa agora: a em andamento ou, senão, a última concluída. */
export function pickTrip(trips: Trip[]): Trip | undefined {
  return trips.find((t) => t.status === 'in_progress') ?? [...trips].reverse().find((t) => t.status === 'completed');
}

export function liveStatus(trip: Trip, stop: TripStop | undefined, now: number = Date.now()): LiveStatus {
  if (!stop) return { kind: 'absent', text: 'Seu filho não está nesta viagem', short: 'Fora desta viagem' };
  if (stop.status === 'skipped') return { kind: 'skipped', text: 'Seu filho não vai nesta viagem', short: 'Não vai nesta viagem' };
  if (trip.status === 'completed' && stop.status !== 'dropped_off') {
    return {
      kind: 'unconfirmed',
      text: 'Viagem encerrada SEM confirmação de entrega. Entre em contato com o motorista.',
      short: 'Encerrada sem confirmação de entrega',
    };
  }
  const toSchool = trip.direction === 'to_school';
  if (stop.status === 'pending') {
    const eta = stop.eta ? etaText(stop.eta, now) : '';
    return toSchool
      ? { kind: 'coming', text: `Van a caminho da sua casa${eta ? ` · previsto ${eta}` : ''}`, short: `Van a caminho${eta ? ` · ${eta}` : ''}` }
      : { kind: 'waiting', text: `Aguardando a van na escola${eta ? ` · previsto ${eta}` : ''}`, short: `Van indo à escola${eta ? ` · ${eta}` : ''}` };
  }
  if (stop.status === 'picked_up') {
    const eta = stop.dropoff_eta ? etaText(stop.dropoff_eta, now) : '';
    return {
      kind: 'onboard',
      text: toSchool
        ? `Seu filho foi buscado às ${formatTime(stop.completed_at)} e está a caminho da escola${eta ? ` · chegada prevista ${eta}` : ''}`
        : `Seu filho saiu da escola às ${formatTime(stop.completed_at)} e está a caminho de casa${eta ? ` · chegada prevista ${eta}` : ''}`,
      short: `${toSchool ? 'A caminho da escola' : 'A caminho de casa'}${eta ? ` · chega ${eta}` : ''}`,
    };
  }
  return {
    kind: 'arrived',
    text: toSchool ? `Seu filho chegou na escola às ${formatTime(stop.completed_at)}` : `Seu filho chegou em casa às ${formatTime(stop.completed_at)}`,
    short: toSchool ? `Chegou na escola às ${formatTime(stop.completed_at)}` : `Chegou em casa às ${formatTime(stop.completed_at)}`,
  };
}
