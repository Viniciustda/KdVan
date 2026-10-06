import { supabase } from './supabase';
import type { Van } from './types';

export const PENDING_JOIN_KEY = 'pending_join_code';

/** Código de convite (8 caracteres) entra direto; ID do motorista (6 caracteres) envia um pedido. */
export type VanInput = { kind: 'code' | 'driverId'; value: string } | { kind: 'bad' };

export function classifyVanInput(raw: string): VanInput {
  const v = raw.trim().replace(/\s+/g, '');
  if (/^[0-9a-f]{8}$/i.test(v)) return { kind: 'code', value: v.toLowerCase() };
  if (/^[0-9a-f]{6}$/i.test(v)) return { kind: 'driverId', value: v.toUpperCase() };
  return { kind: 'bad' };
}

export type VanJoinResult = { kind: 'linked' } | { kind: 'requested' } | { kind: 'invalid'; message: string };

/** Vincula o filho à van pelo código ou pede para entrar pelo ID do motorista. Lança em erro de rede/servidor. */
export async function joinVan(studentId: string, raw: string): Promise<VanJoinResult> {
  const input = classifyVanInput(raw);
  if (input.kind === 'bad') {
    return { kind: 'invalid', message: 'Digite o código de convite (8 caracteres) ou o ID do motorista (6 caracteres).' };
  }
  if (input.kind === 'code') {
    const { data, error } = await supabase.rpc('link_student_to_van', { p_student_id: studentId, p_code: input.value });
    if (error) throw error;
    return data ? { kind: 'linked' } : { kind: 'invalid', message: 'Código inválido. Confira com o motorista.' };
  }
  const { data, error } = await supabase.rpc('request_van_join', { p_student: studentId, p_driver_id: input.value });
  if (error) throw error;
  return data ? { kind: 'requested' } : { kind: 'invalid', message: 'ID de motorista não encontrado. Confira com o motorista.' };
}

export const inviteLink = (code: string) => `transporteescolar://join?code=${code}`;

/** Mensagem para o motorista mandar aos pais (WhatsApp/SMS). */
export function inviteMessage(van: Pick<Van, 'name' | 'invite_code' | 'public_id'>): string {
  return [
    `Para o seu filho entrar na ${van.name} pelo app Transporte Escolar:`,
    '1. Instale o app, crie sua conta de responsável e cadastre seu filho.',
    `2. Na tela do filho, em "Vincular a uma van", digite o código ${van.invite_code} (entra direto) ou o ID do motorista ${van.public_id} (envia um pedido para eu aceitar).`,
    `Se já tem o app, toque: ${inviteLink(van.invite_code)}`,
  ].join('\n');
}
