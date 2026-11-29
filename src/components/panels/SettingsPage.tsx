import React, { useState } from 'react';
import { Sun, Moon, Save } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';

interface SettingsPageProps {
  onShowToast: (msg: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onShowToast }) => {
  const { theme, toggleTheme } = useTheme();
  const [workspaceName, setWorkspaceName] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('rg_pref_ws') || 'Random Forest Study';
    }
    return 'Random Forest Study';
  });
  const [mode, setMode] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('rg_pref_mode') || 'Adapted';
    return 'Adapted';
  });
  const [dataset, setDataset] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('rg_pref_dataset') || 'OpenML:52350';
    }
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
    <div className="mx-auto max-w-5xl p-6 space-y-6 animate-fade-in">
      <div className="border-b border-border pb-5 space-y-1.5">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
          Workspace Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Appearance tokens, default reproduction parameters, and inspector behavior.
        </p>
      </div>

      {/* Architectural Hairline Settings Grid */}
      <div className="relative border border-border bg-card rounded-specimen">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
          {/* Appearance Settings */}
          <div className="p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">Appearance &amp; Interface</h2>
              <p className="text-sm text-muted-foreground">
                Theme tokens and graph workspace defaults.
              </p>
            </div>

            <div className="border-t border-border divide-y divide-border">
              <div className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-foreground">Color Theme</div>
                  <div className="text-xs text-muted-foreground">
                    Obsidian Dark / Crisp Slate Light
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={toggleTheme}>
                  {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
                  <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                </Button>
              </div>

              <div className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-foreground">Graph Node Mode</div>
                  <div className="text-xs text-muted-foreground">Switchable on canvas toolbar</div>
                </div>
                <Badge variant="outline">Cards / Memory</Badge>
              </div>

              <div className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-foreground">Default Inspector</div>
                  <div className="text-xs text-muted-foreground">Auto-open on edge select</div>
                </div>
                <Badge variant="secondary">Open</Badge>
              </div>

              <div className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-foreground">Motion &amp; Reduced Motion</div>
                  <div className="text-xs text-muted-foreground">
                    Respects OS prefers-reduced-motion
                  </div>
                </div>
                <Badge variant="success">Optimized</Badge>
              </div>
            </div>
          </div>

          {/* Workspace Preferences */}
          <div className="p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">Reproduction Defaults</h2>
              <p className="text-sm text-muted-foreground">
                Client-side defaults saved to browser storage.
              </p>
            </div>

            <div className="space-y-4 border-t border-border pt-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="pref-ws-name"
                  className="block text-xs font-mono uppercase tracking-wider text-muted-foreground"
                >
                  Workspace Label
                </label>
                <input
                  id="pref-ws-name"
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  className="w-full rounded-machined border border-input bg-secondary/30 px-3 py-2 text-sm text-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pref-mode"
                  className="block text-xs font-mono uppercase tracking-wider text-muted-foreground"
                >
                  Default Reproduction Mode
                </label>
                <select
                  id="pref-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="w-full rounded-machined border border-input bg-secondary/30 px-3 py-2 text-sm text-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
                >
                  <option value="Adapted">Adapted (empirically supported)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pref-dataset"
                  className="block text-xs font-mono uppercase tracking-wider text-muted-foreground"
                >
                  Default Dataset Reference
                </label>
                <input
                  id="pref-dataset"
                  type="text"
                  value={dataset}
                  onChange={(e) => setDataset(e.target.value)}
                  className="w-full rounded-machined border border-input bg-secondary/30 px-3 py-2 text-sm text-foreground font-mono focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
                />
              </div>

              <Button className="w-full" onClick={handleSave}>
                <Save className="size-4" />
                <span>Save Preferences</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
