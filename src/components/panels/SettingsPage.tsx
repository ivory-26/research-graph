import React, { useState } from 'react';
import { Sun, Moon, Save } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Separator } from '../ui/separator';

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
    <div className="mx-auto max-w-5xl p-6 space-y-6 animate-fade-in">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Workspace Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure appearance, default reproduction parameters, and client inspection behavior.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Appearance Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance & Interface</CardTitle>
            <CardDescription className="text-sm">
              Theme tokens and graph workspace defaults.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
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

            <Separator />

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-foreground">Graph Node Mode</div>
                <div className="text-xs text-muted-foreground">Switchable from canvas toolbar</div>
              </div>
              <Badge variant="outline">Cards / Memory</Badge>
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-foreground">Default Inspector</div>
                <div className="text-xs text-muted-foreground">Auto-open when edge selected</div>
              </div>
              <Badge variant="secondary">Open</Badge>
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-foreground">Motion & Reduced Motion</div>
                <div className="text-xs text-muted-foreground">
                  Respects OS prefers-reduced-motion
                </div>
              </div>
              <Badge variant="success">Optimized</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Workspace Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reproduction Defaults</CardTitle>
            <CardDescription className="text-sm">
              Client-side defaults persisted locally in browser storage.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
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
                className="w-full rounded-lg border border-input bg-secondary/50 px-3 py-2 text-sm text-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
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
                className="w-full rounded-lg border border-input bg-secondary/50 px-3 py-2 text-sm text-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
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
                className="w-full rounded-lg border border-input bg-secondary/50 px-3 py-2 text-sm text-foreground font-mono focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
              />
            </div>

            <Button className="w-full" onClick={handleSave}>
              <Save className="size-4" />
              <span>Save Preferences</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
