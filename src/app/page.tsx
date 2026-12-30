'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase, ConfiguracionSorteo, TicketParticipante } from '@/lib/supabase';
import Navbar from '@/components/Navbar';
import {
  Ticket,
  Search,
  CheckCircle2,
  XCircle,
  Trophy,
  Tv,
  Sparkles,
  Gift,
} from 'lucide-react';
import confetti from 'canvas-confetti';

function convertirUrlEmbed(url: string): string | null {
  if (!url) return null;
  const cleanUrl = url.trim();

  // YouTube (watch, live, shorts, youtu.be)
  const ytMatch = cleanUrl.match(
    /(?:youtube\.com\/(?:watch\?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`;
  }

  // Facebook Video / Live
  if (cleanUrl.includes('facebook.com') || cleanUrl.includes('fb.watch')) {
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
      cleanUrl
    )}&show_text=false&autoplay=true`;
  }

  return cleanUrl;
}

export default function HomePage() {
  const [config, setConfig] = useState<ConfiguracionSorteo | null>(null);
  const [ganadores, setGanadores] = useState<TicketParticipante[]>([]);
  const [totalTickets, setTotalTickets] = useState<number>(0);

  // Buscador de ticket
  const [busquedaTicket, setBusquedaTicket] = useState('');
  const [resultadoBusqueda, setResultadoBusqueda] = useState<{
    estado: 'idle' | 'encontrado' | 'no_encontrado';
    ticket?: TicketParticipante;
  }>({ estado: 'idle' });
  const [buscando, setBuscando] = useState(false);

  const cargarDatos = useCallback(async () => {
    const [{ data: cfg }, { data: win }, { count }] = await Promise.all([
      supabase
        .from('configuracion_sorteo')
        .select('*')
        .eq('id', 1)
        .single(),
      supabase
        .from('tickets_participantes')
        .select('*')
        .not('es_ganador', 'is', null)
        .order('es_ganador', { ascending: true }),
      supabase
        .from('tickets_participantes')
        .select('*', { count: 'exact', head: true }),
    ]);

    if (cfg) setConfig(cfg as ConfiguracionSorteo);
    if (win) setGanadores(win as TicketParticipante[]);
    if (typeof count === 'number') setTotalTickets(count);
  }, []);

  useEffect(() => {
    let activo = true;

    const inicializar = async () => {
      if (activo) {
        await cargarDatos();
      }
    };

    void inicializar();

    const visitanteId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;

    const canal = supabase
      .channel('cambios-sorteo', {
        config: {
          presence: { key: visitanteId },
        },
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'configuracion_sorteo' },
        () => {
          if (activo) void cargarDatos();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tickets_participantes' },
        () => {
          if (activo) void cargarDatos();
        }
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await canal.track({
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      activo = false;
      supabase.removeChannel(canal);
    };
  }, [cargarDatos]);

  useEffect(() => {
    if (ganadores.length > 0) {
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
    }
  }, [ganadores.length]);

  const verificarTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const codigo = busquedaTicket.trim().toUpperCase();
    if (!codigo) return;

    setBuscando(true);
    const { data } = await supabase
      .from('tickets_participantes')
      .select('*')
      .ilike('numero_ticket', codigo)
      .maybeSingle();

    if (data) {
      setResultadoBusqueda({
        estado: 'encontrado',
        ticket: data as TicketParticipante,
      });
    } else {
      setResultadoBusqueda({ estado: 'no_encontrado' });
    }
    setBuscando(false);
  };

  const embedUrl = config?.url_transmision
    ? convertirUrlEmbed(config.url_transmision)
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar enVivo={config?.en_vivo} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Banner superior estilo tarjeta resumen Ebenezer */}
        <section className="bg-[#0B3B3C] text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#145354] relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-semibold mb-2">
                <span>✨ ¡4 GANADORES, 4 PREMIOS! • Participación en Caja</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                {config?.titulo || 'Gran Sorteo'}
              </h1>

              <p className="text-sm sm:text-base text-teal-100/90 max-w-2xl mt-2">
                {config?.subtitulo ||
                  'Queremos premiar tu preferencia. Por cada compra mayor a $10, recibes un cupón para participar en nuestro sorteo. ¡Tu lealtad tiene premio en Ebenezer Store!'}
              </p>
            </div>
            {/* <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl px-5 py-4 shrink-0 text-center">
              <span className="text-xs uppercase tracking-wider text-teal-200 block">
                Tickets en caja
              </span>
              <span className="text-3xl sm:text-4xl font-extrabold text-white mt-0.5 block">
                {totalTickets}
              </span>
            </div> */}
          </div>
        </section>

        {/* Grid principal: Transmisión + Verificador de Ticket */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna izquierda (2/3): Transmisión en vivo */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1E8E8E]/10 text-[#1E8E8E] flex items-center justify-center">
                  <Tv className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                    Transmisión del Sorteo
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sigue la extracción de tickets de la caja en tiempo real
                  </p>
                </div>
              </div>
            </div>

            <div className="aspect-video bg-slate-950 relative flex items-center justify-center">
              {embedUrl && config?.en_vivo ? (
                <iframe
                  src={embedUrl}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="text-center px-6 py-10 max-w-md space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-white/10 text-teal-300 flex items-center justify-center mx-auto">
                    <Tv className="w-7 h-7" />
                  </div>
                  <h3 className="text-white font-semibold text-lg">
                    La transmisión comenzará pronto
                  </h3>
                  <p className="text-slate-400 text-sm">
                    Mantén esta ventana abierta o entra desde el enlace que te enviamos a tu WhatsApp cuando inicie el sorteo.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Columna derecha (1/3): Verificar Ticket + 4 Premios */}
          <div className="space-y-6">
            {/* Buscador de ticket */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1D8FE1]/10 text-[#1D8FE1] flex items-center justify-center">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                    Consulta tu Ticket
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verifica que tu boleto esté registrado
                  </p>
                </div>
              </div>

              <form onSubmit={verificarTicket} className="space-y-2.5">
                <div className="relative">
                  <input
                    type="text"
                    value={busquedaTicket}
                    onChange={(e) => setBusquedaTicket(e.target.value)}
                    placeholder="Ej: Eb201"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30 focus:border-[#1E8E8E] uppercase font-medium"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                </div>
                <button
                  type="submit"
                  disabled={buscando}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#1E8E8E] hover:bg-[#177373] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60"
                >
                  {buscando ? 'Consultando...' : 'Verificar mi Ticket'}
                </button>
              </form>

              {resultadoBusqueda.estado === 'encontrado' && resultadoBusqueda.ticket && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-900 space-y-0.5">
                    <p className="font-bold">
                      ¡Ticket #{resultadoBusqueda.ticket.numero_ticket} confirmado!
                    </p>
                    {resultadoBusqueda.ticket.nombre_cliente && (
                      <p>Participante: {resultadoBusqueda.ticket.nombre_cliente}</p>
                    )}
                    <p className="text-emerald-700">
                      Tu boleto ya está dentro de la caja oficial.
                    </p>
                  </div>
                </div>
              )}

              {resultadoBusqueda.estado === 'no_encontrado' && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
                  <XCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-900">
                    <p className="font-bold">No encontramos ese número</p>
                    <p className="text-amber-700 mt-0.5">
                      Revisa el código exacto de tu boleto o consúltanos en tienda.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Cuadro de los 4 Premios / Ganadores */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                    Los 4 Ganadores
                  </h2>
                  <p className="text-xs text-slate-500">
                    Resultados oficiales del sorteo
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((puesto) => {
                  const ganador = ganadores.find((g) => g.es_ganador === puesto);
                  const nombrePremio =
                    puesto === 1
                      ? 'Gandor/a Freidora de aire'
                      : puesto === 2
                      ? 'Gandor/a Canasta Navideña'
                      : puesto === 3
                      ? 'Gandor/a Set Herramientas'
                      : 'Gandor/a Muñeca YOORA';

                  return (
                    <div
                      key={puesto}
                      className={`p-3.5 rounded-xl border flex items-center justify-between ${
                        ganador
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-slate-50 border-slate-200/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center ${
                            ganador
                              ? 'bg-amber-500 text-white'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {puesto}°
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            {nombrePremio}
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {ganador
                              ? `Ticket #${ganador.numero_ticket}${
                                  ganador.nombre_cliente
                                    ? ` • ${ganador.nombre_cliente}`
                                    : ''
                                }`
                              : 'Por sortear en vivo...'}
                          </p>
                        </div>
                      </div>
                      <Gift
                        className={`w-4 h-4 ${
                          ganador ? 'text-amber-500' : 'text-slate-300'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}