import { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Download,
  Terminal,
  PanelRight,
  PanelLeft,
  Menu,
  Play,
  Sun,
  Moon,
  MoreHorizontal,
  PenSquare,
  LogOut,
  Check,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/utils';
import { PAGE_TITLES, type PageId } from './Sidebar';

export interface WorkspaceOption {
  id: string;
  name: string;
  subtitle?: string;
}

interface NavbarProps {
  currentWorkspace?: string;
  activeWorkspaceId?: string;
  workspaces?: WorkspaceOption[];
  onSelectWorkspace?: (workspaceId: string) => void;
  currentPage?: PageId;
  showInspectorToggle?: boolean;
  isInspectorOpen?: boolean;
  onToggleInspector?: () => void;
  onOpenApproval: () => void;
  onOpenExport: () => void;
  onToggleConsole: () => void;
  onOpenNoteComposer?: () => void;
  onSignOut?: () => void;
  onToggleSidebar?: () => void;
  onOpenMobileNav?: () => void;
}

function getWorkspaceStatus(currentWorkspace: string): {
  label: string;
  variant: 'success' | 'brand' | 'warning' | 'destructive';
} {
  if (currentWorkspace.includes('database') && !currentWorkspace.includes('loading')) {
    return { label: 'Database', variant: 'success' };
  }
  if (currentWorkspace.includes('loading')) {
    return { label: 'Loading', variant: 'warning' };
  }
  if (currentWorkspace.includes('unavailable')) {
    return { label: 'Unavailable', variant: 'destructive' };
  }
  return { label: 'Demo Fixture', variant: 'brand' };
}

export function Navbar({
  currentWorkspace = 'research-graph · demo fixture',
  activeWorkspaceId,
  workspaces = [{ id: 'research-graph', name: 'Research Graph' }],
  onSelectWorkspace,
  currentPage = 'overview',
  showInspectorToggle = false,
  isInspectorOpen = false,
  onToggleInspector,
  onOpenApproval,
  onOpenExport,
  onToggleConsole,
  onOpenNoteComposer,
  onSignOut,
  onToggleSidebar,
  onOpenMobileNav,
}: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const currentWsObj =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const workspaceDisplayName = currentWsObj?.name ?? 'Research Graph';
  const statusInfo = getWorkspaceStatus(currentWorkspace);
  const pageTitle = PAGE_TITLES[currentPage];

  return (
    <header className="sticky top-0 z-40 flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-card/95 px-3 sm:px-4 backdrop-blur-md select-none">
      {/* Left: Mobile Nav + Breadcrumb + Workspace Selector */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
        {onOpenMobileNav && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="md:hidden shrink-0"
          >
            <Menu className="size-4" />
          </Button>
        )}

        {onToggleSidebar && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar width"
            title="Toggle sidebar (⌘B)"
            className="hidden md:inline-flex shrink-0"
          >
            <PanelLeft className="size-4" />
          </Button>
        )}

        {/* Machined Workspace Switcher Dropdown */}
        <div className="relative min-w-0" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((o) => !o)}
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            className={cn(
              'flex max-w-full items-center gap-1.5 rounded-machined border px-2.5 py-1 text-sm font-medium text-foreground transition-colors duration-150 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring',
              dropdownOpen
                ? 'border-border-strong bg-accent'
                : 'border-border bg-secondary/40 hover:bg-accent/70'
            )}
          >
            <span className="truncate max-w-28 sm:max-w-44 font-semibold">
              {workspaceDisplayName}
            </span>
            <ChevronDown
              className={cn(
                'size-3.5 shrink-0 text-muted-foreground transition-transform duration-150',
                dropdownOpen && 'rotate-180'
              )}
            />
          </button>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-label="Workspaces"
              className="absolute left-0 top-full z-50 mt-1.5 w-72 rounded-specimen border border-border bg-popover p-1.5 text-popover-foreground shadow-md animate-fade-in"
            >
              <div className="px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Switch Workspace
              </div>
              <div className="space-y-0.5">
                {workspaces.map((ws) => {
                  const isSelected = ws.id === activeWorkspaceId;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectWorkspace?.(ws.id);
                        setDropdownOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 rounded-machined px-2.5 py-2 text-left transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-accent text-accent-foreground'
                          : 'text-foreground hover:bg-accent/60'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{ws.name}</div>
                        {ws.subtitle && (
                          <div className="truncate text-xs text-muted-foreground mt-0.5">
                            {ws.subtitle}
                          </div>
                        )}
                      </div>
                      {isSelected && <Check className="size-4 shrink-0 text-brand mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Hairline Breadcrumb Divider & Active Page Title */}
        <span
          aria-hidden="true"
          className="hidden sm:inline-block h-4 w-px shrink-0 bg-border"
        />
        <span className="hidden sm:inline truncate text-sm font-medium text-muted-foreground">
          {pageTitle}
        </span>

        {/* Data Mode Specimen Stamp */}
        <Badge variant={statusInfo.variant} className="hidden lg:inline-flex shrink-0">
          {statusInfo.label}
        </Badge>
      </div>

      {/* Right: Contextual Actions */}
      <div className="flex shrink-0 items-center gap-2">
        {onOpenNoteComposer && showInspectorToggle && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenNoteComposer}
            title="Add freehand note node"
            aria-label="Add Note"
          >
            <PenSquare className="size-3.5" />
            <span className="hidden sm:inline">Note</span>
          </Button>
        )}

        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={onOpenApproval}
        >
          <Play className="size-3.5 fill-current" />
          <span className="sm:hidden">Run</span>
          <span className="hidden sm:inline">Plan &amp; Run</span>
        </Button>

        {/* Secondary Overflow Menu */}
        <div className="relative" ref={menuRef}>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More workspace options"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="size-4" />
          </Button>

          {menuOpen && (
            <div className="absolute right-0 top-full z-50 mt-1.5 w-52 rounded-specimen border border-border bg-popover p-1.5 text-popover-foreground shadow-md animate-fade-in">
              <button
                type="button"
                onClick={() => {
                  onToggleConsole();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-machined px-2.5 py-2 text-sm text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <Terminal className="size-4 text-muted-foreground" />
                <span>Console</span>
              </button>

              {showInspectorToggle && onToggleInspector && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleInspector();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2.5 rounded-machined px-2.5 py-2 text-sm text-foreground hover:bg-accent transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <PanelRight className="size-4 text-muted-foreground" />
                    <span>Inspector</span>
                  </span>
                  <span
                    className={cn(
                      'text-xs font-mono',
                      isInspectorOpen ? 'text-brand font-semibold' : 'text-muted-foreground'
                    )}
                  >
                    {isInspectorOpen ? 'Open' : 'Closed'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onOpenExport();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-machined px-2.5 py-2 text-sm text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <Download className="size-4 text-muted-foreground" />
                <span>Export workspace…</span>
              </button>

              <div className="my-1 border-t border-border" />

              <button
                type="button"
                onClick={() => toggleTheme()}
                className="flex w-full items-center justify-between rounded-machined px-2.5 py-2 text-sm text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  {theme === 'dark' ? (
                    <Sun className="size-4 text-muted-foreground" />
                  ) : (
                    <Moon className="size-4 text-muted-foreground" />
                  )}
                  <span>Theme</span>
                </span>
                <span className="text-xs font-mono text-muted-foreground capitalize">
                  {theme}
                </span>
              </button>

              {onSignOut && (
                <>
                  <div className="my-1 border-t border-border" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-machined px-2.5 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="size-4" />
                    <span>Sign out</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
