import React, { useState, useEffect } from 'react';
import { Minus, Square, X } from 'lucide-react';
import { AccLogo } from '../assets/logo';

interface WindowFrameProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onClose?: () => void;
  children: React.ReactNode;
  className?: string;
  headerAction?: React.ReactNode;
  allowMinimize?: boolean;
  asModal?: boolean;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({
  title,
  subtitle,
  icon,
  onClose,
  children,
  className = '',
  headerAction,
  allowMinimize = true,
  asModal = true,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Lock body scroll when popup is open
  useEffect(() => {
    if (asModal && !isMinimized) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = 'unset';
      };
    }
  }, [asModal, isMinimized]);

  const frameContent = (
    <div
      className={`bg-white isolate relative border border-violet-300/60 rounded-2xl sm:rounded-3xl shadow-[0_24px_70px_-15px_rgba(22,8,59,0.65)] overflow-hidden transition-shadow duration-200 flex flex-col min-h-0 ${
        isMaximized
          ? 'fixed inset-2 sm:inset-4 z-50 rounded-2xl shadow-2xl'
          : `w-full max-w-5xl ${isMinimized ? 'h-auto' : 'max-h-[92vh]'} ${className}`
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Unified Cosmic Royal-Indigo Window Header with Official AccLogo + Full Platform Name */}
      <div className="relative bg-gradient-to-r from-[#16083b] via-[#2e1065] to-[#172554] px-3 sm:px-5 py-2.5 sm:py-3 border-b border-violet-300/25 flex items-center justify-between gap-2 select-none shrink-0 shadow-sm overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0 pr-1">
          <div className="p-0.5 rounded-full bg-gradient-to-tr from-amber-400/50 via-fuchsia-400/40 to-cyan-300/50 shrink-0 shadow-[0_0_12px_rgba(251,191,36,0.28)]">
            <AccLogo
              spin3d
              orbitRings={false}
              size="custom"
              className="w-8 h-8 sm:w-9 sm:h-9 shrink-0"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="acc-brand-3d-header font-display font-black text-[11px] sm:text-xs tracking-tight leading-[1.25] xs:whitespace-nowrap">
                ACC GAMING INDIA
              </span>
              <span className="hidden xs:inline-flex items-center px-1.5 py-0.2 rounded-full bg-white/12 border border-white/20 text-[8.5px] font-black text-amber-200 tracking-wide uppercase">
                🇮🇳 Official
              </span>
              {icon && (
                <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-white/10 border border-white/15 shrink-0 [&>svg]:w-3 [&>svg]:h-3">
                  {icon}
                </span>
              )}
            </div>
            <h3 className="text-xs sm:text-sm font-black text-white tracking-tight leading-[1.35] truncate mt-0.5">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[10px] sm:text-[11px] text-amber-200/90 leading-[1.35] truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
          {headerAction}

          {allowMinimize && (
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="w-7 h-7 rounded-xl flex items-center justify-center text-violet-100 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 transition-colors cursor-pointer"
              title={isMinimized ? 'Restore' : 'Minimize'}
              type="button"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => setIsMaximized(!isMaximized)}
            className="w-7 h-7 rounded-xl flex items-center justify-center text-violet-100 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 transition-colors cursor-pointer"
            title={isMaximized ? 'Restore size' : 'Maximize'}
            type="button"
          >
            <Square className="w-3 h-3" />
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-xl flex items-center justify-center text-white bg-rose-600/90 hover:bg-rose-500 hover:scale-105 active:scale-95 transition-all ml-0.5 cursor-pointer shadow-xs border border-white/25"
              title="Close window (बंद करें)"
              type="button"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Window Body - Auto-fitted clean surface */}
      {!isMinimized && (
        <div className="flex-1 min-h-0 overflow-y-auto bg-gradient-to-b from-slate-50/70 to-white p-2.5 sm:p-5 text-slate-800 overscroll-contain">
          {children}
        </div>
      )}
    </div>
  );

  if (asModal) {
    return (
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center p-1.5 sm:p-4 md:p-6 bg-[#090418]/80 backdrop-blur-sm overflow-hidden"
        onClick={onClose}
      >
        {frameContent}
      </div>
    );
  }

  return frameContent;
};
