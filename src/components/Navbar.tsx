'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Radio, LogOut, Eye } from 'lucide-react';

interface NavbarProps {
  enVivo?: boolean;
  esAdmin?: boolean;
  onLogout?: () => void;
}

const SESSION_PIN_KEY = 'ebenezer_admin_pin';

export default function Navbar({
  enVivo = false,
  esAdmin = false,
  onLogout,
}: NavbarProps) {
  const router = useRouter();
  const [tieneSesionAdmin, setTieneSesionAdmin] = useState(false);

  useEffect(() => {
    const checkSesion = () => {
      const activa = Boolean(sessionStorage.getItem(SESSION_PIN_KEY));
      setTieneSesionAdmin(activa);
    };

    queueMicrotask(checkSesion);
    window.addEventListener('storage', checkSesion);
    window.addEventListener('ebenezer-auth-change', checkSesion);

    return () => {
      window.removeEventListener('storage', checkSesion);
      window.removeEventListener('ebenezer-auth-change', checkSesion);
    };
  }, []);

  const cerrarSesion = () => {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    setTieneSesionAdmin(false);
    window.dispatchEvent(new Event('ebenezer-auth-change'));
    if (onLogout) {
      onLogout();
    } else {
      router.push('/');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Identidad Ebenezer Store */}
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <img
            src="/eben_st.png"
            alt="Ebenezer Store"
            className="h-10 sm:h-11 w-auto max-w-[170px] object-contain transition-transform duration-200 group-hover:scale-[1.02]"
          />
          <div>
            <span className="font-bold text-slate-900 tracking-tight text-base sm:text-lg block leading-none">
              Ebenezer Store
            </span>
            <span className="text-[11px] font-medium text-[#1E8E8E] tracking-wide">
              SORTEO OFICIAL
            </span>
          </div>
        </Link>

        {/* Estado + Controles exclusivos de Admin */}
        <div className="flex items-center gap-2 sm:gap-3">
          {enVivo ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 border border-red-200">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              EN VIVO AHORA
            </span>
          ) : (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
              <Radio className="w-3.5 h-3.5 text-[#1E8E8E]" />
              Transmisión programada
            </span>
          )}

          {tieneSesionAdmin && (
            <>
              {esAdmin ? (
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Vista pública</span>
                </Link>
              ) : (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-[#0B3B3C] hover:bg-[#125456] text-white transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Panel Admin</span>
                </Link>
              )}

              <button
                type="button"
                onClick={cerrarSesion}
                title="Cerrar sesión de administrador"
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/70 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cerrar sesión</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}