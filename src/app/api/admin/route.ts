import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('Faltan variables de entorno de Supabase en el servidor.');
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { pin, action, payload } = body ?? {};

    const serverPin = process.env.ADMIN_PIN;
    if (!serverPin || typeof pin !== 'string' || pin.trim() !== serverPin) {
      return NextResponse.json(
        { error: 'PIN de administrador inválido.' },
        { status: 401 }
      );
    }

    const supabaseAdmin = getServiceClient();

    switch (action) {
      case 'saveConfig': {
        const { data, error } = await supabaseAdmin
          .from('configuracion_sorteo')
          .upsert({
            id: 1,
            titulo:
              typeof payload?.titulo === 'string' && payload.titulo.trim()
                ? payload.titulo.trim()
                : 'Gran Sorteo Ebenezer Store',
            subtitulo:
              typeof payload?.subtitulo === 'string'
                ? payload.subtitulo.trim()
                : '',
            url_transmision:
              typeof payload?.url_transmision === 'string'
                ? payload.url_transmision.trim()
                : '',
            en_vivo: Boolean(payload?.en_vivo),
            actualizado_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true, data });
      }

      case 'toggleLive': {
        const enVivo = Boolean(payload?.en_vivo);
        const { error } = await supabaseAdmin
          .from('configuracion_sorteo')
          .update({
            en_vivo: enVivo,
            actualizado_at: new Date().toISOString(),
          })
          .eq('id', 1);

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true });
      }

      case 'createTicket': {
        const { data, error } = await supabaseAdmin
          .from('tickets_participantes')
          .insert({
            numero_ticket: payload?.numero_ticket,
            nombre_cliente: payload?.nombre_cliente ?? null,
            whatsapp: payload?.whatsapp,
            monto_compra: payload?.monto_compra ?? 10,
            enlace_enviado: false,
            es_ganador: null,
          })
          .select()
          .single();

        if (error) {
          return NextResponse.json(
            {
              error: error.message,
              code: error.code,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({ ok: true, data });
      }

      case 'deleteTicket': {
        const { error } = await supabaseAdmin
          .from('tickets_participantes')
          .delete()
          .eq('id', payload?.id);

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true });
      }

      case 'markSent': {
        const { error } = await supabaseAdmin
          .from('tickets_participantes')
          .update({ enlace_enviado: true })
          .eq('id', payload?.id);

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true });
      }

      case 'setWinner': {
        const puesto = Number(payload?.puesto);
        const winnerId = payload?.winnerId;

        if (![1, 2, 3, 4].includes(puesto) || !winnerId) {
          return NextResponse.json(
            { error: 'Datos de ganador inválidos.' },
            { status: 400 }
          );
        }

        await supabaseAdmin
          .from('tickets_participantes')
          .update({ es_ganador: null })
          .eq('es_ganador', puesto);

        const { error } = await supabaseAdmin
          .from('tickets_participantes')
          .update({ es_ganador: puesto })
          .eq('id', winnerId);

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true });
      }

      case 'clearWinner': {
        const puesto = Number(payload?.puesto);
        const { error } = await supabaseAdmin
          .from('tickets_participantes')
          .update({ es_ganador: null })
          .eq('es_ganador', puesto);

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json(
          { error: 'Acción no reconocida.' },
          { status: 400 }
        );
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error interno en el servidor.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}