import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface ConfiguracionSorteo {
  id: number;
  titulo: string;
  subtitulo: string;
  url_transmision: string;
  en_vivo: boolean;
}

export interface TicketParticipante {
  id: string;
  numero_ticket: string;
  nombre_cliente: string | null;
  whatsapp: string;
  monto_compra: number;
  enlace_enviado: boolean;
  es_ganador: number | null;
  creado_at: string;
}