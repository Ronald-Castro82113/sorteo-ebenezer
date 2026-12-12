'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  supabase,
  ConfiguracionSorteo,
  TicketParticipante,
} from '@/lib/supabase';
import Navbar from '@/components/Navbar';
import {
  Lock,
  TicketPlus,
  Send,
  Tv,
  Trophy,
  CheckCircle2,
  Trash2,
  ExternalLink,
  Shuffle,
  Play,
  Square,
  Copy,
  Check,
} from 'lucide-react';
import { Search, X } from 'lucide-react';



const SESSION_PIN_KEY = 'ebenezer_admin_pin';

function formatearWhatsAppEcuador(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('593')) return digits;
  if (digits.startsWith('09') && digits.length === 10) {
    return `593${digits.slice(1)}`;
  }
  if (digits.startsWith('9') && digits.length === 9) {
    return `593${digits}`;
  }
  return digits;
}

export default function AdminPage() {
  const [adminPin, setAdminPin] = useState<string>('');
  const [autenticado, setAutenticado] = useState(false);
  const [verificandoPin, setVerificandoPin] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [errorPin, setErrorPin] = useState('');

  // Datos del sorteo
  const [config, setConfig] = useState<ConfiguracionSorteo>({
    id: 1,
    titulo: 'Gran Sorteo Ebenezer Store',
    subtitulo:
      'Por compras mayores a $10 deposita tu ticket en la caja y participa en vivo.',
    url_transmision: '',
    en_vivo: false,
  });
  const [tickets, setTickets] = useState<TicketParticipante[]>([]);
  const [guardandoConfig, setGuardandoConfig] = useState(false);
  const [mensajeToast, setMensajeToast] = useState<string | null>(null);
  const [conectadosEnVivo, setConectadosEnVivo] = useState<number>(0);

  // Formulario de registro de ticket
  const [numeroTicket, setNumeroTicket] = useState('Eb');
  const [nombreCliente, setNombreCliente] = useState('');
  const [whatsappInput, setWhatsappInput] = useState('');
  const [montoCompra, setMontoCompra] = useState('10.00');
  const [registrando, setRegistrando] = useState(false);

  // Enlace público de la web para enviar por WhatsApp
  const [urlPublicaWeb, setUrlPublicaWeb] = useState('');
  const [enviandoLote, setEnviandoLote] = useState(false);
  const [indiceLote, setIndiceLote] = useState(0);
  const [copiado, setCopiado] = useState(false);

  // Buscador por nombre o WhatsApp
  const [busquedaCliente, setBusquedaCliente] = useState('');

  // Sorteo de 4 ganadores
  const [puestoSeleccionado, setPuestoSeleccionado] = useState<1 | 2 | 3 | 4>(1);
  const [ticketManual, setTicketManual] = useState('');
  const [sorteando, setSorteando] = useState(false);

  const mostrarAviso = (texto: string) => {
    setMensajeToast(texto);
    setTimeout(() => {
      setMensajeToast((actual) => (actual === texto ? null : actual));
    }, 3500);
  };

  const llamarAdminApi = useCallback(
    async <T = unknown>(
      action: string,
      payload: Record<string, unknown> = {},
      pinOverride?: string
    ): Promise<{ ok: boolean; data?: T; error?: string; code?: string }> => {
      const pinUsar = pinOverride ?? adminPin;
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinUsar, action, payload }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: json?.error || 'Error en la operación.',
          code: json?.code,
        };
      }
      return { ok: true, data: json?.data as T };
    },
    [adminPin]
  );

  useEffect(() => {
    queueMicrotask(() => {
      const savedPin = sessionStorage.getItem(SESSION_PIN_KEY);
      if (savedPin) {
        setAdminPin(savedPin);
        setAutenticado(true);
      }
    });
  }, []);

  const cargarTodo = useCallback(async () => {
    const [{ data: cfg }, { data: listaTickets }] = await Promise.all([
      supabase.from('configuracion_sorteo').select('*').eq('id', 1).single(),
      supabase
        .from('tickets_participantes')
        .select('*')
        .order('creado_at', { ascending: false }),
    ]);

    if (cfg) {
      setConfig(cfg as ConfiguracionSorteo);
    }
    if (listaTickets) {
      setTickets(listaTickets as TicketParticipante[]);
    }
  }, []);

  useEffect(() => {
    if (!autenticado) return;
    let activo = true;
    const iniciar = async () => {
      if (activo) await cargarTodo();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [autenticado, cargarTodo]);

  useEffect(() => {
    if (!autenticado) return;

    const canalPresencia = supabase.channel('cambios-sorteo');

    canalPresencia
      .on('presence', { event: 'sync' }, () => {
        const estado = canalPresencia.presenceState();
        setConectadosEnVivo(Object.keys(estado).length);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(canalPresencia);
    };
  }, [autenticado]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const limpio = pinInput.trim();
    if (!limpio) {
      setErrorPin('Ingresa tu PIN.');
      return;
    }

    setVerificandoPin(true);
    setErrorPin('');

    // Validamos el PIN contra el servidor sin tocar datos
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: limpio, action: 'ping', payload: {} }),
    });
    const json = await res.json().catch(() => ({}));
    setVerificandoPin(false);

    if (res.status === 401 || json?.error === 'PIN de administrador inválido.') {
      setErrorPin('PIN incorrecto. Intenta nuevamente.');
      return;
    }

    sessionStorage.setItem(SESSION_PIN_KEY, limpio);
    window.dispatchEvent(new Event('ebenezer-auth-change'));
    setAdminPin(limpio);
    setAutenticado(true);
    setPinInput('');
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    setAdminPin('');
    setAutenticado(false);
    setPinInput('');
  };

  const guardarConfiguracion = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardandoConfig(true);
    const res = await llamarAdminApi('saveConfig', {
      titulo: config.titulo,
      subtitulo: config.subtitulo,
      url_transmision: config.url_transmision,
      en_vivo: config.en_vivo,
    });
    setGuardandoConfig(false);

    if (!res.ok) {
      mostrarAviso(`Error al guardar: ${res.error}`);
    } else {
      mostrarAviso('Configuración de transmisión actualizada.');
    }
  };

  const toggleEnVivo = async () => {
    const nuevoEstado = !config.en_vivo;
    setConfig((prev) => ({ ...prev, en_vivo: nuevoEstado }));
    const res = await llamarAdminApi('toggleLive', { en_vivo: nuevoEstado });

    if (res.ok) {
      mostrarAviso(
        nuevoEstado ? '¡Transmisión marcada EN VIVO!' : 'Transmisión pausada.'
      );
    } else {
      setConfig((prev) => ({ ...prev, en_vivo: !nuevoEstado }));
      mostrarAviso(`No se pudo cambiar estado: ${res.error}`);
    }
  };

  const registrarTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const codigoLimpio = numeroTicket.trim().toUpperCase();
    const waLimpio = formatearWhatsAppEcuador(whatsappInput);
    const montoNum = parseFloat(montoCompra) || 10;

    if (!codigoLimpio || codigoLimpio === 'EB') {
      mostrarAviso('Ingresa el número del ticket físico (ej: EB001).');
      return;
    }
    if (waLimpio.length < 9) {
      mostrarAviso('Ingresa un número de WhatsApp válido.');
      return;
    }

    const ticketExistente = tickets.find(
      (t) => t.numero_ticket.toUpperCase() === codigoLimpio
    );
    if (ticketExistente) {
      mostrarAviso(`El ticket #${codigoLimpio} ya está registrado.`);
      return;
    }

    const whatsappExistente = tickets.find((t) => t.whatsapp === waLimpio);
    if (whatsappExistente) {
      mostrarAviso(
        `Este número de WhatsApp ya está registrado (Ticket #${whatsappExistente.numero_ticket}).`
      );
      return;
    }

    setRegistrando(true);
    const res = await llamarAdminApi<TicketParticipante>('createTicket', {
      numero_ticket: codigoLimpio,
      nombre_cliente: nombreCliente.trim() || null,
      whatsapp: waLimpio,
      monto_compra: montoNum,
    });
    setRegistrando(false);

    if (!res.ok) {
      if (res.code === '23505') {
        if (res.error?.includes('whatsapp')) {
          mostrarAviso('Este número de WhatsApp ya está registrado.');
        } else {
          mostrarAviso(`El ticket #${codigoLimpio} ya está registrado.`);
        }
      } else {
        mostrarAviso(`No se pudo registrar: ${res.error}`);
      }
      return;
    }

    if (res.data) {
      setTickets((prev) => [res.data as TicketParticipante, ...prev]);
    }
    setNumeroTicket('Eb');
    setNombreCliente('');
    setWhatsappInput('');
    setMontoCompra('10.00');
    mostrarAviso(`Ticket #${codigoLimpio} guardado con WhatsApp ${waLimpio}.`);
  };

  const eliminarTicket = async (id: string, codigo: string) => {
    const res = await llamarAdminApi('deleteTicket', { id });
    if (res.ok) {
      setTickets((prev) => prev.filter((t) => t.id !== id));
      mostrarAviso(`Ticket #${codigo} eliminado.`);
    } else {
      mostrarAviso(`No se pudo eliminar: ${res.error}`);
    }
  };

  const construirUrlWhatsApp = (ticket: TicketParticipante) => {
    const origenActual =
      typeof window !== 'undefined' ? window.location.origin : '';
    const enlaceDestino = urlPublicaWeb.trim() || origenActual;
    const saludo = ticket.nombre_cliente
      ? `¡Hola ${ticket.nombre_cliente}!`
      : '¡Hola!';
    const texto = `${saludo} \nGracias por preferir *Ebenezer Store.* \nTu *Ticket #${ticket.numero_ticket}* ya está participando por uno de los *4 premios* de nuestro Gran Sorteo. \nSerá el 29 de diciembre con transmisión en vivo; mientras tanto, consulta tu ticket aquí:\n${enlaceDestino}`;
    return `https://wa.me/${ticket.whatsapp}?text=${encodeURIComponent(texto)}`;
  };

  const marcarComoEnviado = async (id: string) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, enlace_enviado: true } : t))
    );
    await llamarAdminApi('markSent', { id });
  };

  const abrirWhatsAppIndividual = async (ticket: TicketParticipante) => {
    const url = construirUrlWhatsApp(ticket);
    window.open(url, '_blank', 'noopener,noreferrer');
    await marcarComoEnviado(ticket.id);
  };

  const enviarATodosPendientes = async () => {
    const pendientes = tickets.filter((t) => !t.enlace_enviado);
    if (pendientes.length === 0) {
      mostrarAviso(
        'Todos los participantes ya tienen el enlace marcado como enviado.'
      );
      return;
    }

    setEnviandoLote(true);
    for (let i = 0; i < pendientes.length; i++) {
      setIndiceLote(i + 1);
      const item = pendientes[i];
      window.open(construirUrlWhatsApp(item), '_blank', 'noopener,noreferrer');
      await marcarComoEnviado(item.id);
      await new Promise((res) => setTimeout(res, 1400));
    }
    setEnviandoLote(false);
    setIndiceLote(0);
    mostrarAviso(`Proceso completado para ${pendientes.length} contactos.`);
  };

  const copiarEnlacePublico = async () => {
    const link = urlPublicaWeb.trim() || window.location.origin;
    await navigator.clipboard.writeText(link);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const asignarGanador = async (modo: 'aleatorio' | 'manual') => {
    const elegibles = tickets.filter((t) => t.es_ganador === null);
    if (elegibles.length === 0) {
      mostrarAviso('No hay tickets elegibles disponibles.');
      return;
    }

    setSorteando(true);
    let elegido: TicketParticipante | undefined;

    if (modo === 'aleatorio') {
      const arrayAleatorio = new Uint32Array(1);
      window.crypto.getRandomValues(arrayAleatorio);
      const idx = arrayAleatorio[0] % elegibles.length;
      elegido = elegibles[idx];
    } else {
      const buscado = ticketManual.trim().toUpperCase();
      elegido = tickets.find((t) => t.numero_ticket.toUpperCase() === buscado);
      if (!elegido) {
        setSorteando(false);
        mostrarAviso(`No se encontró el ticket #${buscado}.`);
        return;
      }
      if (
        elegido.es_ganador !== null &&
        elegido.es_ganador !== puestoSeleccionado
      ) {
        setSorteando(false);
        mostrarAviso(
          `El ticket #${elegido.numero_ticket} ya ganó el ${elegido.es_ganador}° premio.`
        );
        return;
      }
    }

    const res = await llamarAdminApi('setWinner', {
      puesto: puestoSeleccionado,
      winnerId: elegido.id,
    });
    setSorteando(false);

    if (res.ok) {
      setTicketManual('');
      await cargarTodo();
      mostrarAviso(
        `¡Ticket #${elegido.numero_ticket} asignado al ${puestoSeleccionado}° Premio!`
      );
    } else {
      mostrarAviso(`No se pudo asignar ganador: ${res.error}`);
    }
  };

  const quitarGanador = async (puesto: number) => {
    const res = await llamarAdminApi('clearWinner', { puesto });
    if (res.ok) {
      await cargarTodo();
      mostrarAviso(`Ganador del ${puesto}° premio retirado.`);
    }
  };

  if (!autenticado) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar esAdmin />
        <main className="flex-1 flex items-center justify-center px-4">
          <form
            onSubmit={handleLogin}
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4"
          >
            <div className="w-11 h-11 rounded-xl bg-[#0B3B3C] text-white flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <div className="text-center space-y-1">
              <h1 className="font-bold text-slate-900 text-lg">
                Panel de Control • Ebenezer Store
              </h1>
              <p className="text-xs text-slate-500">
                Ingresa tu PIN de administrador para gestionar tickets y envíos
              </p>
            </div>

            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Ingresa tu PIN"
              autoFocus
              className="w-full px-3.5 py-2.5 text-center text-base tracking-widest rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30 focus:border-[#1E8E8E]"
            />

            {errorPin && (
              <p className="text-xs text-red-600 font-medium text-center">
                {errorPin}
              </p>
            )}

            <button
              type="submit"
              disabled={verificandoPin}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1E8E8E] hover:bg-[#177373] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            >
              {verificandoPin ? 'Verificando...' : 'Entrar al Panel'}
            </button>
          </form>
        </main>
      </div>
    );
  }

  const pendientesCount = tickets.filter((t) => !t.enlace_enviado).length;
  const terminoBusqueda = busquedaCliente.trim().toLowerCase();
  const digitosBusqueda = busquedaCliente.replace(/\D/g, '');

  const ticketsFiltrados = tickets.filter((t) => {
    if (!terminoBusqueda) return true;
    const coincideNombre = (t.nombre_cliente ?? '')
      .toLowerCase()
      .includes(terminoBusqueda);
    const coincideTicket = t.numero_ticket
      .toLowerCase()
      .includes(terminoBusqueda);
    const coincideWhatsApp =
      digitosBusqueda.length > 0 && t.whatsapp.includes(digitosBusqueda);

    return coincideNombre || coincideTicket || coincideWhatsApp;
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar enVivo={config.en_vivo} esAdmin onLogout={handleLogout} />

      {mensajeToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0B3B3C] text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-lg border border-white/15 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{mensajeToast}</span>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0B3B3C] text-white rounded-2xl p-5">
            <span className="text-xs text-teal-200 uppercase tracking-wider">
              Tickets en caja
            </span>
            <p className="text-3xl font-extrabold mt-1">{tickets.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <span className="text-xs text-slate-500 uppercase tracking-wider">
              Enlace pendiente por enviar
            </span>
            <p className="text-3xl font-extrabold text-[#1D8FE1] mt-1">
              {pendientesCount}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500 uppercase tracking-wider">
                Estado del directo
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {config.en_vivo ? 'Transmisión activa' : 'En espera'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleEnVivo}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                config.en_vivo
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-[#1E8E8E] hover:bg-[#177373] text-white'
              }`}
            >
              {config.en_vivo ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Detener Vivo
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Iniciar Vivo
                </>
              )}
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <span className="text-xs text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Viendo ahora
            </span>
            <p className="text-3xl font-extrabold text-emerald-600 mt-1">
              {conectadosEnVivo}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={registrarTicket}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#1E8E8E]/10 text-[#1E8E8E] flex items-center justify-center">
                <TicketPlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base">
                  Registrar Ticket de Caja
                </h2>
                <p className="text-xs text-slate-500">
                  Anota el ticket que el cliente depositó + su WhatsApp
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  N.° de Ticket *
                </label>
                <input
                  type="text"
                  value={numeroTicket}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setNumeroTicket(val.startsWith('EB') ? val : `EB${val.replace(/^E?B?/i, '')}`);
                  }}
                  placeholder="Ej: Eb001"
                  required
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30 focus:border-[#1E8E8E] uppercase font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp del Cliente *
                </label>
                <input
                  type="tel"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder="Ej: 0991234567"
                  required
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30 focus:border-[#1E8E8E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre (opcional)
                </label>
                <input
                  type="text"
                  value={nombreCliente}
                  onChange={(e) => setNombreCliente(e.target.value)}
                  placeholder="Ej: María López"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30 focus:border-[#1E8E8E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Compra ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="10"
                  value={montoCompra}
                  onChange={(e) => setMontoCompra(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30 focus:border-[#1E8E8E]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={registrando}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1E8E8E] hover:bg-[#177373] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            >
              {registrando ? 'Guardando...' : 'Guardar Ticket y WhatsApp'}
            </button>
          </form>

          <form
            onSubmit={guardarConfiguracion}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#1D8FE1]/10 text-[#1D8FE1] flex items-center justify-center">
                <Tv className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base">
                  Configurar Transmisión en Vivo
                </h2>
                <p className="text-xs text-slate-500">
                  Pega el enlace de YouTube Live o Facebook Live
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Título del Evento
                </label>
                <input
                  type="text"
                  value={config.titulo}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, titulo: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  URL del Video / Transmisión en Vivo
                </label>
                <input
                  type="url"
                  value={config.url_transmision}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      url_transmision: e.target.value,
                    }))
                  }
                  placeholder="https://www.youtube.com/watch?v=... o link de Facebook"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={guardandoConfig}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0B3B3C] hover:bg-[#125456] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            >
              {guardandoConfig ? 'Guardando...' : 'Guardar Enlace de Transmisión'}
            </button>
          </form>
        </div>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base">
                  Sortear o Registrar los 4 Ganadores
                </h2>
                <p className="text-xs text-slate-500">
                  Puedes sortear al azar en el sistema o ingresar el número del ticket que saques de la caja
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end bg-slate-50 p-4 rounded-xl border border-slate-200/70">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Premio a asignar
              </label>
              <select
                value={puestoSeleccionado}
                onChange={(e) =>
                  setPuestoSeleccionado(Number(e.target.value) as 1 | 2 | 3 | 4)
                }
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white font-medium"
              >
                <option value={1}>1.er Premio</option>
                <option value={2}>2.º Premio</option>
                <option value={3}>3.er Premio</option>
                <option value={4}>4.º Premio</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ticket físico sacado de la caja (opcional)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ticketManual}
                  onChange={(e) => setTicketManual(e.target.value.toUpperCase())}
                  placeholder="Ej: EB012"
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white uppercase font-semibold"
                />
                <button
                  type="button"
                  disabled={sorteando}
                  onClick={() => void asignarGanador('manual')}
                  className="px-3.5 py-2.5 rounded-xl bg-[#0B3B3C] hover:bg-[#125456] text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Asignar
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={sorteando}
              onClick={() => void asignarGanador('aleatorio')}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              Sortear {puestoSeleccionado}° Ganador al Azar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((puesto) => {
              const ganador = tickets.find((t) => t.es_ganador === puesto);
              return (
                <div
                  key={puesto}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between"
                >
                  <div>
                    <span className="text-xs font-bold text-amber-600">
                      {puesto}° PREMIO
                    </span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {ganador
                        ? `Ticket #${ganador.numero_ticket}${
                            ganador.nombre_cliente
                              ? ` (${ganador.nombre_cliente})`
                              : ''
                          }`
                        : 'Sin asignar'}
                    </p>
                    {ganador && (
                      <p className="text-xs text-slate-500">
                        WA: {ganador.whatsapp}
                      </p>
                    )}
                  </div>
                  {ganador && (
                    <button
                      type="button"
                      onClick={() => void quitarGanador(puesto)}
                      className="text-xs text-red-600 hover:underline font-medium cursor-pointer"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-bold text-slate-900 text-base">
                Envío de Enlace por WhatsApp ({tickets.length} registrados)
              </h2>
              <p className="text-xs text-slate-500">
                Verifica que el enlace público sea el correcto y presiona enviar para notificar a tus clientes
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                <input
                  type="text"
                  value={urlPublicaWeb}
                  onChange={(e) => setUrlPublicaWeb(e.target.value)}
                  placeholder="https://sorteo-eben.casmitech.com"
                  className="bg-transparent text-xs text-slate-700 font-medium focus:outline-none w-44 sm:w-56"
                />
                <button
                  type="button"
                  onClick={() => void copiarEnlacePublico()}
                  className="text-slate-500 hover:text-slate-900 p-1 cursor-pointer"
                  title="Copiar enlace"
                >
                  {copiado ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>

              <button
                type="button"
                disabled={enviandoLote || pendientesCount === 0}
                onClick={() => void enviarATodosPendientes()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E8E8E] hover:bg-[#177373] text-white font-bold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {enviandoLote
                  ? `Enviando (${indiceLote}/${pendientesCount})...`
                  : `Enviar a Todos (${pendientesCount} pendientes)`}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={busquedaCliente}
                onChange={(e) => setBusquedaCliente(e.target.value)}
                placeholder="Buscar por nombre o WhatsApp (ej: María o 099...)"
                className="w-full pl-9 pr-8 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E8E8E]/30 focus:border-[#1E8E8E]"
              />
              {busquedaCliente && (
                <button
                  type="button"
                  onClick={() => setBusquedaCliente('')}
                  className="text-slate-400 hover:text-slate-700 absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {terminoBusqueda && (
              <span className="text-xs text-slate-500">
                Mostrando{' '}
                <strong className="text-slate-800">
                  {ticketsFiltrados.length}
                </strong>{' '}
                de {tickets.length}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 px-3">Ticket</th>
                  <th className="py-2.5 px-3">Cliente</th>
                  <th className="py-2.5 px-3">WhatsApp</th>
                  <th className="py-2.5 px-3">Estado Enlace</th>
                  <th className="py-2.5 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {ticketsFiltrados.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-bold text-slate-900">
                      #{t.numero_ticket}
                      {t.es_ganador && (
                        <span className="ml-2 inline-block px-2 py-0.5 text-[11px] rounded-full bg-amber-100 text-amber-800 font-bold">
                          {t.es_ganador}° Premio
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {t.nombre_cliente || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-700">
                      {t.whatsapp}
                    </td>
                    <td className="py-3 px-3">
                      {t.enlace_enviado ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Enviado
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                          Pendiente
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void abrirWhatsAppIndividual(t)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void eliminarTicket(t.id, t.numero_ticket)
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          title="Eliminar ticket"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {ticketsFiltrados.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-slate-400"
                    >
                      {terminoBusqueda
                        ? `No se encontraron tickets para "${busquedaCliente.trim()}".`
                        : 'Aún no hay tickets registrados. Empieza anotando el primero arriba.'}
                    </td>
                  </tr>
                )}

              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}