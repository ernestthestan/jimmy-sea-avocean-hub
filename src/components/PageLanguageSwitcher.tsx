import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Languages, ChevronDown, Check, RotateCcw, Loader2, Globe } from 'lucide-react';
import { TRANSLATION_LANGUAGES } from '../lib/translateService';
import type { SiteLanguageCode } from '../lib/wholePageTranslator';

interface PageLanguageSwitcherProps {
  value: SiteLanguageCode;
  isTranslating: boolean;
  onChange: (lang: SiteLanguageCode) => void;
}

export const PageLanguageSwitcher: React.FC<PageLanguageSwitcherProps> = ({
  value,
  isTranslating,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedLang =
    value === 'original' ? null : TRANSLATION_LANGUAGES.find((l) => l.code === value) || null;

  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const width = 236;
    const viewportW = window.innerWidth;
    const left = Math.max(12, Math.min(rect.right - width, viewportW - width - 12));
    setMenuPos({
      top: rect.bottom + 6,
      left,
      width,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleClickOutside = (e: MouseEvent) => {
      if (
        buttonRef.current?.contains(e.target as Node) ||
        menuRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open]);

  return (
    <div className="relative inline-flex items-center" data-no-translate="true">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={
          selectedLang
            ? `Page translated to ${selectedLang.name} (${selectedLang.nativeName}). Click to change language or revert to Original.`
            : 'Translate the entire site into your preferred language'
        }
        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold shadow-xs border transition-all cursor-pointer active:scale-95 shrink-0 ${
          selectedLang
            ? 'bg-purple-600 hover:bg-purple-700 text-white border-purple-500/80'
            : 'bg-white/90 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#1A3668] dark:text-slate-200 border-slate-200/80 dark:border-slate-700'
        }`}
      >
        {isTranslating ? (
          <Loader2 className={`w-3.5 h-3.5 animate-spin ${selectedLang ? 'text-white' : 'text-purple-600 dark:text-purple-400'}`} />
        ) : (
          <Languages className={`w-3.5 h-3.5 ${selectedLang ? 'text-white' : 'text-purple-600 dark:text-purple-400'}`} />
        )}
        {selectedLang ? (
          <span className="inline-flex items-center gap-1 max-w-[120px] truncate">
            <span>{selectedLang.flag}</span>
            <span className="truncate">{selectedLang.nativeName}</span>
          </span>
        ) : (
          <span>Language</span>
        )}
        <ChevronDown
          className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''} ${
            selectedLang ? 'text-white/85' : 'text-slate-400'
          }`}
        />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            data-no-translate="true"
            style={{
              position: 'fixed',
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              zIndex: 9999,
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>Translate Whole Page</span>
              </span>
              {selectedLang && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('original');
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Revert</span>
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto py-1">
              {/* Original / Default Option */}
              <button
                type="button"
                role="option"
                aria-selected={value === 'original'}
                onClick={() => {
                  onChange('original');
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-left transition-colors cursor-pointer ${
                  value === 'original'
                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                    : 'text-[#1A3668] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className="text-sm leading-none">🌐</span>
                  <span className="truncate">Original (No Translation)</span>
                </span>
                {value === 'original' && <Check className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />}
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

              {TRANSLATION_LANGUAGES.map((lang) => {
                const isSelected = value === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(lang.code);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                        : 'text-[#1A3668] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span className="text-sm leading-none">{lang.flag}</span>
                      <span className="truncate">
                        {lang.name}
                        {lang.nativeName !== lang.name && (
                          <span className="ml-1 font-medium text-slate-400 dark:text-slate-500">
                            · {lang.nativeName}
                          </span>
                        )}
                      </span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
