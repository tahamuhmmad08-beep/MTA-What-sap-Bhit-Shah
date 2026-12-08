import { Check, Moon, Palette, Sparkles, Sun } from 'lucide-react';
import { resolveAsset } from '../api';
import {
  BHIT_SHAH_SHRINE_PHOTO,
  BOTANICAL_WALLPAPER,
  CHAT_THEMES,
} from '../themes';
import { ChatThemeId, UserSettings } from '../types';

interface ThemesPanelProps {
  activeThemeId: ChatThemeId;
  settings: UserSettings;
  darkMode: boolean;
  onSelectTheme: (id: ChatThemeId) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onToggleDarkMode: () => void;
}

export function ThemesPanel({
  activeThemeId,
  settings,
  darkMode,
  onSelectTheme,
  onUpdateSettings,
  onToggleDarkMode,
}: ThemesPanelProps) {
  const activeTheme = CHAT_THEMES[activeThemeId];

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-[#0B141A] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className={`${activeTheme.headerBg} text-white rounded-2xl p-5 shadow-sm`}>
          <div className="flex items-center gap-2 text-xs font-semibold text-white/85 mb-1">
            <Palette className="w-4 h-4" />
            <span>Colorful Customization</span>
          </div>
          <h2 className="font-display font-bold text-xl">
            MTA WhatsApp Bhit Shah Theme Studio
          </h2>
          <p className="text-xs sm:text-sm text-white/85 mt-0.5">
            Switch color palettes, Bhit Shah Shrine background opacity, and appearance mode
          </p>
        </div>

        <section className="bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl p-5 space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Color Themes
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.values(CHAT_THEMES).map((t) => {
              const selected = t.id === activeThemeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    selected
                      ? 'border-[#00A884] ring-2 ring-[#00A884]/25 bg-slate-50 dark:bg-[#202C33]'
                      : 'border-slate-200 dark:border-[#2A3942] hover:bg-slate-50 dark:hover:bg-[#202C33]/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      style={{
                        background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})`,
                      }}
                      className="w-10 h-10 rounded-xl shrink-0 shadow-xs"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Header & chat bubbles
                      </p>
                    </div>
                  </div>
                  {selected && (
                    <span className="w-6 h-6 rounded-full bg-[#00A884] text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section className="bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={resolveAsset(
                  settings.wallpaperMode === 'botanical'
                    ? BOTANICAL_WALLPAPER
                    : BHIT_SHAH_SHRINE_PHOTO
                )}
                alt="Chat background"
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-[#2A3942]"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#00A884]" />
                  <span>Home & Chat Background</span>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Currently set to{' '}
                  {settings.wallpaperMode === 'bhit-shrine'
                    ? `Bhit Shah Shrine (${settings.wallpaperOpacity}% opacity)`
                    : settings.wallpaperMode === 'botanical'
                    ? `Botanical Pattern (${settings.wallpaperOpacity}% opacity)`
                    : 'Clean Solid'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ wallpaperMode: 'bhit-shrine' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  settings.wallpaperMode === 'bhit-shrine'
                    ? `${activeTheme.accentBg} text-white`
                    : 'bg-slate-100 dark:bg-[#202C33]'
                }`}
              >
                Shrine
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ wallpaperMode: 'botanical' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  settings.wallpaperMode === 'botanical'
                    ? `${activeTheme.accentBg} text-white`
                    : 'bg-slate-100 dark:bg-[#202C33]'
                }`}
              >
                Botanical
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ wallpaperMode: 'solid' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  settings.wallpaperMode === 'solid'
                    ? `${activeTheme.accentBg} text-white`
                    : 'bg-slate-100 dark:bg-[#202C33]'
                }`}
              >
                Solid
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-[#202C33] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-[#202C33] flex items-center justify-center text-slate-700 dark:text-slate-200">
                {darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Appearance Mode
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Currently using {darkMode ? 'Dark Mode' : 'Light Mode'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#202C33] hover:bg-slate-200 dark:hover:bg-[#2A3942] text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              Switch to {darkMode ? 'Light' : 'Dark'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
