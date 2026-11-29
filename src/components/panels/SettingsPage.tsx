import React, { useState } from 'react';
import { Sun, Moon, Save } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface SettingsPageProps {
  onShowToast: (msg: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onShowToast }) => {
  const { theme, toggleTheme } = useTheme();
  const [workspaceName, setWorkspaceName] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('rg_pref_ws') || 'Random Forest Study';
    return 'Random Forest Study';
  });
  const [mode, setMode] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('rg_pref_mode') || 'Adapted';
    return 'Adapted';
  });
  const [dataset, setDataset] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('rg_pref_dataset') || 'OpenML:52350';
    return 'OpenML:52350';
  });

  const handleSave = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('rg_pref_ws', workspaceName);
      localStorage.setItem('rg_pref_mode', mode);
      localStorage.setItem('rg_pref_dataset', dataset);
    }
    onShowToast('Preferences saved to browser storage.');
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto animate-fade-in font-sans">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Appearance Settings */}
        <div className="rounded-[10px] border border-[var(--border-primary)] bg-[var(--card-bg)] p-6 space-y-4">
          <div className="text-[14px] font-semibold text-[var(--text-primary)] tracking-tight">
            Appearance
          </div>

          <div className="space-y-3 pt-1 text-[13px]">
            <div className="flex justify-between items-center border-b border-[var(--border-primary)] pb-3">
              <div>
                <div className="text-[var(--text-primary)] font-semibold">Color theme</div>
                <div className="text-[12px] text-[var(--text-dim)]">Obsidian Dark / Crisp Slate Light</div>
              </div>
              <button
                onClick={toggleTheme}
                className="rounded-[6px] px-3 py-1.5 border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[13px] hover:text-[#f97316] transition flex items-center gap-1.5"
              >
                {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>
            </div>

            <div className="flex justify-between items-center border-b border-[var(--border-primary)] pb-3">
              <div>
                <div className="text-[var(--text-primary)] font-semibold">Graph node style</div>
                <div className="text-[12px] text-[var(--text-dim)]">Switchable on canvas toolbar</div>
              </div>
              <strong className="text-[var(--text-primary)]">Rounded cards / Circles</strong>
            </div>

            <div className="flex justify-between items-center border-b border-[var(--border-primary)] pb-3">
              <div>
                <div className="text-[var(--text-primary)] font-semibold">Default inspector</div>
                <div className="text-[12px] text-[var(--text-dim)]">Auto-open on edge select</div>
              </div>
              <span className="badge-solid-white rounded-[6px]">OPEN</span>
            </div>

            <div className="flex justify-between items-center">
              <div>
                <div className="text-[var(--text-primary)] font-semibold">Motion & animations</div>
                <div className="text-[12px] text-[var(--text-dim)]">GPU accelerated particle flow</div>
              </div>
              <strong className="text-emerald-600 dark:text-emerald-400">OPTIMIZED</strong>
            </div>
          </div>
        </div>

        {/* Workspace Preferences */}
        <div className="rounded-[10px] border border-[var(--border-primary)] bg-[var(--card-bg)] p-6 space-y-4">
          <div className="text-[14px] font-semibold text-[var(--text-primary)] tracking-tight">
            Workspace preferences
          </div>

          <div className="space-y-3 pt-1 text-[13px]">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-dim)] mb-1">
                Workspace name
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-primary)] px-3 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[#f97316]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-dim)] mb-1">
                Default reproduction mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-primary)] px-3 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[#f97316]"
              >
                <option value="Adapted">Adapted (empirically supported)</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-dim)] mb-1">
                Default dataset
              </label>
              <input
                type="text"
                value={dataset}
                onChange={(e) => setDataset(e.target.value)}
                className="w-full rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-primary)] px-3 py-2 font-mono text-[13px] text-[var(--text-primary)] outline-none focus:border-[#f97316]"
              />
            </div>

            <button
              onClick={handleSave}
              className="w-full mt-2 py-2.5 rounded-[8px] bg-[#f97316] text-black font-semibold text-[13px] hover:bg-[#ea580c] transition flex items-center justify-center gap-1.5"
            >
              <Save className="h-4 w-4" />
              <span>Save preferences</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};