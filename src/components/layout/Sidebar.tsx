import { useId, useState, type ElementType, type RefObject } from 'react';
import {
  LayoutDashboard,
  Network,
  BookOpen,
  MessageSquare,
  Bot,
  FlaskConical,
  GitCompare,
  Cpu,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { Dialog } from 'radix-ui';
import { DEMO_NODES, DEMO_SOURCES, DEMO_STRATEGIES } from '../../data/demoWorkspace';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '../ui/tooltip';

export type PageId =
  | 'overview'
  | 'graph'
  | 'sources'
  | 'ask'
  | 'agents'
  | 'experiments'
  | 'compare'
  | 'strategies'
  | 'settings';

export const PAGE_TITLES: Record<PageId, string> = {
  overview: 'Overview',
  graph: 'Research Graph',
  sources: 'Sources',
  ask: 'Ask Research',
  agents: 'Agent Monitor',
  experiments: 'Experiments',
  compare: 'Run Comparison',
  strategies: 'Strategies',
  settings: 'Settings',
};

interface SidebarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  showFixtureCounts: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  mobileTriggerRef?: RefObject<HTMLButtonElement | null>;
}

interface NavItem {
  id: PageId;
  label: string;
  icon: ElementType;
  group: 'workspace' | 'verify';
  fixtureBadge?: number;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'workspace' },
  { id: 'graph', label: 'Research Graph', icon: Network, group: 'workspace', fixtureBadge: DEMO_NODES.length },
  { id: 'sources', label: 'Sources', icon: BookOpen, group: 'workspace', fixtureBadge: DEMO_SOURCES.length },
  { id: 'ask', label: 'Ask Research', icon: MessageSquare, group: 'workspace' },
  { id: 'agents', label: 'Agent Monitor', icon: Bot, group: 'verify' },
  { id: 'experiments', label: 'Experiments', icon: FlaskConical, group: 'verify' },
  { id: 'compare', label: 'Run Comparison', icon: GitCompare, group: 'verify' },
  { id: 'strategies', label: 'Strategies', icon: Cpu, group: 'verify', fixtureBadge: DEMO_STRATEGIES.length },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'verify' },
];

function SidebarContent({
  currentPage,
  onNavigate,
  showFixtureCounts,
  isCollapsed,
  onToggleCollapse,
  onCloseMobile,
  isMobile = false,
}: SidebarProps & { isMobile?: boolean }) {
  const collapsed = !isMobile && Boolean(isCollapsed);
  const shouldReduceMotion = useReducedMotion();
  const layoutGroupId = useId();
  const [hoveredPage, setHoveredPage] = useState<PageId | null>(null);

  const workspaceItems = NAV_ITEMS.filter((item) => item.group === 'workspace');
  const verifyItems = NAV_ITEMS.filter((item) => item.group === 'verify');

  const indicatorTransition = shouldReduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34 };

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    if (isMobile && onCloseMobile) {
      onCloseMobile();
    }
  };

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = currentPage === item.id;
    const isHovered = hoveredPage === item.id;
    const countLabel = showFixtureCounts ? item.fixtureBadge : undefined;

    const buttonNode = (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelect(item.id)}
        onMouseEnter={() => setHoveredPage(item.id)}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group relative flex w-full items-center gap-3 rounded-machined text-sm font-medium transition-colors duration-150 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring',
          collapsed ? 'justify-center px-0 py-2.5' : 'px-3 py-2',
          isActive
            ? 'text-sidebar-accent-foreground'
            : 'text-muted-foreground hover:text-sidebar-foreground'
        )}
      >
        {isHovered && !isActive && (
          <motion.span
            layoutId="sidebar-nav-hover"
            aria-hidden="true"
            transition={indicatorTransition}
            className="pointer-events-none absolute inset-0 rounded-machined bg-sidebar-accent/70"
          />
        )}
        {isActive && (
          <motion.span
            layoutId="sidebar-nav-active"
            aria-hidden="true"
            transition={indicatorTransition}
            className="pointer-events-none absolute inset-0 rounded-machined border border-sidebar-border bg-sidebar-accent"
          />
        )}
        {isActive && (
          <motion.span
            layoutId="sidebar-nav-bar"
            aria-hidden="true"
            transition={indicatorTransition}
            className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 z-10 w-0.5 bg-brand"
          />
        )}
        <Icon
          className={cn(
            'relative z-10 size-4 shrink-0 transition-colors duration-150',
            isActive ? 'text-brand' : 'text-muted-foreground group-hover:text-foreground'
          )}
        />
        {!collapsed && (
          <span className="relative z-10 truncate flex-1 text-left">{item.label}</span>
        )}
        {!collapsed && countLabel && (
          <Badge variant="secondary" className="relative z-10 ml-auto">
            {countLabel}
          </Badge>
        )}
      </button>
    );

    if (collapsed) {
      return (
        <Tooltip key={item.id}>
          <TooltipTrigger asChild>{buttonNode}</TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            <div className="flex items-center gap-2">
              <span>{item.label}</span>
              {countLabel && <span className="font-mono opacity-75">({countLabel})</span>}
            </div>
          </TooltipContent>
        </Tooltip>
      );
    }

    return buttonNode;
  };

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground select-none">
      {/* Brand Header */}
      <div
        className={cn(
          'flex h-14 items-center border-b border-sidebar-border shrink-0',
          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
        )}
      >
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          aria-label="ResearchGraph Overview"
          className={cn(
            'flex items-center gap-2.5 text-left cursor-pointer focus-visible:ring-2 focus-visible:ring-ring rounded-machined outline-none',
            collapsed && 'justify-center'
          )}
          title="ResearchGraph Overview"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-machined border border-brand/35 bg-brand-muted text-brand">
            <Network className="size-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <div className="font-serif text-sm font-semibold tracking-tight text-foreground truncate">
                ResearchGraph
              </div>
              <div className="text-xs font-mono text-muted-foreground truncate">
                Verification Lab
              </div>
            </div>
          )}
        </button>

        {isMobile ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X className="size-4" />
          </Button>
        ) : (
          !collapsed &&
          onToggleCollapse && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onToggleCollapse}
                  aria-label="Collapse sidebar"
                >
                  <PanelLeftClose className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Collapse sidebar (⌘B)</TooltipContent>
            </Tooltip>
          )
        )}
      </div>

      {/* Navigation Sections */}
      <LayoutGroup id={layoutGroupId}>
        <nav
          aria-label="Workspace navigation"
          onMouseLeave={() => setHoveredPage(null)}
          className="flex-1 overflow-y-auto px-2 py-3 space-y-4"
        >
          <div className="space-y-1">
            {!collapsed && (
              <div className="px-3 pb-1 text-xs font-mono uppercase tracking-wider text-dim">
                Workspace
              </div>
            )}
            {workspaceItems.map(renderNavItem)}
          </div>

          <div className="space-y-1 border-t border-sidebar-border pt-3.5">
            {!collapsed && (
              <div className="px-3 pb-1 text-xs font-mono uppercase tracking-wider text-dim">
                Verification
              </div>
            )}
            {verifyItems.map(renderNavItem)}
          </div>
        </nav>
      </LayoutGroup>

      {/* Bottom Specimen Status & Expand Control */}
      <div className="border-t border-sidebar-border p-2 shrink-0">
        {collapsed && onToggleCollapse ? (
          <div className="flex justify-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onToggleCollapse}
                  aria-label="Expand sidebar"
                >
                  <PanelLeftOpen className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar (⌘B)</TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-specimen border border-sidebar-border bg-card px-2.5 py-2 text-xs font-mono">
            <span className="flex items-center gap-2 text-muted-foreground tabular-nums">
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 shrink-0 rounded-specimen',
                  showFixtureCounts ? 'bg-brand' : 'bg-status-ok'
                )}
              />
              <span>{showFixtureCounts ? 'Fixture Demo' : 'Live DB'}</span>
            </span>
            {!isMobile && (
              <kbd className="rounded-specimen border border-border bg-secondary px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                ⌘B
              </kbd>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  const { isCollapsed = false, mobileOpen = false, onCloseMobile, mobileTriggerRef } = props;

  return (
    <>
      {/* Desktop Rail / Sidebar */}
      <aside
        className={cn(
          'hidden md:flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar z-30 overflow-hidden transition-width duration-200 motion-reduce:transition-none',
          isCollapsed ? 'w-15' : 'w-58'
        )}
      >
        <SidebarContent {...props} />
      </aside>

      <Dialog.Root open={mobileOpen} onOpenChange={(open) => { if (!open) onCloseMobile?.(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-xs md:hidden" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-full flex-col border-r border-sidebar-border bg-sidebar shadow-xl outline-none md:hidden"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              mobileTriggerRef?.current?.focus();
            }}
          >
            <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
            <SidebarContent {...props} isMobile />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
