import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  Award,
  BookmarkCheck,
  Calendar,
  Compass,
  CornerDownLeft,
  Download,
  FileSearch,
  FileText,
  GitCompare,
  Home,
  Inbox,
  KeyRound,
  Map as MapIcon,
  MapPin,
  Moon,
  Palette,
  Radar,
  Radio,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import type { TenderRecord } from '../types/tender';
import { ALL_DISTRICT_NAMES, DISTRICT_TO_PROVINCE } from '../lib/sriLankaGeography';
import { parseNaturalCommand } from '../lib/commandParser';

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tenders: TenderRecord[];
  currentRoute: string;
  resolvedColorMode: 'light' | 'dark';
  onNavigate: (target: string) => void;
  onOpenTender: (id: string) => void;
  onToggleColorMode: () => void;
}

interface PaletteItem {
  id: string;
  group:
    | 'Smart Command'
    | 'Navigation'
    | 'Tenders'
    | 'Sri Lanka Districts'
    | 'Quick Actions';
  title: string;
  subtitle: string;
  hint?: string;
  keywords: string;
  icon: ReactNode;
  onSelect: () => void;
}

interface NavCommandDef {
  id: string;
  label: string;
  description: string;
  shortcut: string;
  keywords: string;
  icon: ReactNode;
}

const NAV_COMMANDS: NavCommandDef[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Daily procurement briefing, KPIs & highlights',
    shortcut: 'Overview',
    keywords: 'home overview summary briefing kpi',
    icon: <Home size={15} />,
  },
  {
    id: 'inbox',
    label: 'Tender Inbox',
    description: 'Actionable triage for new, unread & amended tenders',
    shortcut: 'Inbox',
    keywords: 'inbox unread new triage notifications amended alerts',
    icon: <Inbox size={15} />,
  },
  {
    id: 'explore',
    label: 'Explore Tenders',
    description: 'Browse, filter & search all Sri Lankan tenders',
    shortcut: 'All Tenders',
    keywords: 'search browse filter notices list all tenders',
    icon: <Compass size={15} />,
  },
  {
    id: 'map',
    label: 'Sri Lanka Map',
    description: 'Interactive 25-district procurement choropleth',
    shortcut: '25 Districts',
    keywords: 'geo geography districts provinces island choropleth',
    icon: <MapIcon size={15} />,
  },
  {
    id: 'radar',
    label: 'Procurement Radar',
    description: 'Upcoming annual procurement plans & early signals',
    shortcut: 'Plans',
    keywords: 'planned future forecast epms pipeline',
    icon: <Radar size={15} />,
  },
  {
    id: 'awards',
    label: 'Contract Awards',
    description: 'Awarded contracts, suppliers & winning values',
    shortcut: 'Awards',
    keywords: 'winners suppliers awarded contracts history',
    icon: <Award size={15} />,
  },
  {
    id: 'saved',
    label: 'Shortlist',
    description: 'Your privately saved tenders & bid status tracker',
    shortcut: 'Saved',
    keywords: 'bookmarks saved shortlist favorites watchlist',
    icon: <BookmarkCheck size={15} />,
  },
  {
    id: 'compare',
    label: 'Compare',
    description: 'Side-by-side comparison matrix for up to 4 tenders',
    shortcut: 'Matrix',
    keywords: 'diff side by side comparison matrix',
    icon: <GitCompare size={15} />,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    description: 'Sri Lanka tender closing deadlines (Asia/Colombo)',
    shortcut: 'Deadlines',
    keywords: 'deadlines schedule dates colombo lkt month week',
    icon: <Calendar size={15} />,
  },
  {
    id: 'digests',
    label: 'Digests',
    description: 'Daily intelligence digests & notice amendments',
    shortcut: 'Changes',
    keywords: 'amendments changelog updates digest summary',
    icon: <FileText size={15} />,
  },
  {
    id: 'review',
    label: 'Extraction Review',
    description: 'Verify flagged dates, OCR extracts & save private corrections',
    shortcut: 'Review',
    keywords: 'review queue extraction flags date conflicts ocr verify corrections',
    icon: <FileSearch size={15} />,
  },
  {
    id: 'gemini',
    label: 'Gemini AI',
    description: 'Private AI assistant for Sri Lankan bid analysis',
    shortcut: 'AI Chat',
    keywords: 'chat ai assistant gemini summarize analyze',
    icon: <Sparkles size={15} />,
  },
  {
    id: 'crawl',
    label: 'Crawl PROMISe',
    description: 'Collect live notices locally from promise.lk',
    shortcut: 'Local Crawl',
    keywords: 'promise crawler import sync capture scrape',
    icon: <Radio size={15} />,
  },
  {
    id: 'coverage',
    label: 'Source Coverage',
    description: 'Live health & telemetry across 216 Sri Lankan sources',
    shortcut: 'Sources',
    keywords: 'sync health connectors telemetry registry ministries',
    icon: <Activity size={15} />,
  },
  {
    id: 'downloads',
    label: 'Downloads',
    description: 'Windows desktop app, Android APK & offline PWA',
    shortcut: 'Devices',
    keywords: 'windows apk android ios macos install desktop pwa',
    icon: <Download size={15} />,
  },
  {
    id: 'appearance',
    label: 'Appearance',
    description: 'Switch design systems, glass intensity & color mode',
    shortcut: 'Themes',
    keywords: 'themes dark light glass liquid swiss material fluent',
    icon: <Palette size={15} />,
  },
  {
    id: 'ai-settings',
    label: 'AI Settings',
    description: 'Configure Gemini API key & private consent controls',
    shortcut: 'API Key',
    keywords: 'api key gemini privacy model configuration',
    icon: <KeyRound size={15} />,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Business profiles, backups & workspace preferences',
    shortcut: 'General',
    keywords: 'profile backup export import preferences workspace',
    icon: <Settings size={15} />,
  },
];

const GROUP_ORDER: PaletteItem['group'][] = [
  'Smart Command',
  'Navigation',
  'Tenders',
  'Sri Lanka Districts',
  'Quick Actions',
];

export function CommandPalette({
  open,
  onClose,
  tenders,
  currentRoute,
  resolvedColorMode,
  onNavigate,
  onOpenTender,
  onToggleColorMode,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [open, onClose]);

  const districtTenderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tender of tenders) {
      const district = tender.district?.trim();
      if (district) {
        counts[district] = (counts[district] ?? 0) + 1;
      }
      if (Array.isArray(tender.districts)) {
        for (const d of tender.districts) {
          if (d && d !== district) {
            counts[d] = (counts[d] ?? 0) + 1;
          }
        }
      }
    }
    return counts;
  }, [tenders]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const matchesAll = (haystack: string) =>
      tokens.length === 0 || tokens.every((tok) => haystack.includes(tok));

    const results: PaletteItem[] = [];

    // 0. Deterministic Local Smart Command (zero AI latency)
    const parsed = parseNaturalCommand(query);
    if (parsed) {
      results.push({
        id: `smart-${parsed.targetRoute}`,
        group: 'Smart Command',
        title: parsed.label,
        subtitle: parsed.description,
        hint: 'Smart',
        keywords: '',
        icon: <Zap size={15} />,
        onSelect: () => {
          onNavigate(parsed.targetRoute);
          onClose();
        },
      });
    }

    // 1. All Navigation Views
    for (const nav of NAV_COMMANDS) {
      const hay = `${nav.label} ${nav.description} ${nav.shortcut} ${nav.keywords} ${nav.id}`.toLowerCase();
      if (matchesAll(hay)) {
        results.push({
          id: `nav-${nav.id}`,
          group: 'Navigation',
          title: nav.label,
          subtitle: nav.description,
          hint: currentRoute === nav.id ? 'Current' : nav.shortcut,
          keywords: hay,
          icon: nav.icon,
          onSelect: () => {
            onNavigate(nav.id);
            onClose();
          },
        });
      }
    }

    // 2. Top 6 Matching Tenders (by title, procuring entity, reference, or district)
    const matchedTenders: TenderRecord[] = [];
    for (const tender of tenders) {
      if (matchedTenders.length >= 6) break;
      const hay = [
        tender.title,
        tender.procuringEntity,
        tender.referenceNumber ?? '',
        tender.district ?? '',
        tender.province ?? '',
        tender.category ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (matchesAll(hay)) {
        matchedTenders.push(tender);
      }
    }
    for (const tender of matchedTenders) {
      const metaParts = [
        tender.procuringEntity,
        tender.referenceNumber,
        tender.district ? `${tender.district} District` : null,
      ].filter(Boolean);
      results.push({
        id: `tender-${tender.id}`,
        group: 'Tenders',
        title: tender.title,
        subtitle: metaParts.join(' · '),
        hint: tender.status === 'closing-soon' ? 'Closing soon' : tender.status,
        keywords: '',
        icon: <FileText size={15} />,
        onSelect: () => {
          onOpenTender(tender.id);
          onClose();
        },
      });
    }

    // 3. All 25 Sri Lankan Districts
    const matchedDistricts = ALL_DISTRICT_NAMES.filter((district) => {
      const province = DISTRICT_TO_PROVINCE[district] ?? '';
      const hay = `${district} ${province} province district sri lanka map`.toLowerCase();
      return matchesAll(hay);
    });
    const visibleDistricts = q ? matchedDistricts : matchedDistricts;
    for (const district of visibleDistricts) {
      const province = DISTRICT_TO_PROVINCE[district] ?? 'Sri Lanka';
      const count = districtTenderCounts[district] ?? 0;
      results.push({
        id: `district-${district}`,
        group: 'Sri Lanka Districts',
        title: `${district} District`,
        subtitle: `${province} Province${count > 0 ? ` · ${count} indexed notice${count === 1 ? '' : 's'}` : ''}`,
        hint: 'Explore',
        keywords: '',
        icon: <MapPin size={15} />,
        onSelect: () => {
          onNavigate(`explore?district=${encodeURIComponent(district)}`);
          onClose();
        },
      });
    }

    // 4. Quick Actions
    const actions: PaletteItem[] = [
      {
        id: 'action-toggle-theme',
        group: 'Quick Actions',
        title: 'Toggle Light / Dark Mode',
        subtitle: `Currently ${resolvedColorMode === 'dark' ? 'Dark' : 'Light'} mode — switch instantly`,
        hint: resolvedColorMode === 'dark' ? 'Light' : 'Dark',
        keywords: 'toggle light dark mode theme appearance color scheme',
        icon: resolvedColorMode === 'dark' ? <Sun size={15} /> : <Moon size={15} />,
        onSelect: () => {
          onToggleColorMode();
          onClose();
        },
      },
      {
        id: 'action-crawl-promise',
        group: 'Quick Actions',
        title: 'Crawl PROMISe Locally',
        subtitle: 'Launch local PROMISe notice collection from your Sri Lankan device',
        hint: 'Crawler',
        keywords: 'crawl promise locally refresh fetch live notices',
        icon: <Radio size={15} />,
        onSelect: () => {
          onNavigate('crawl');
          onClose();
        },
      },
      {
        id: 'action-ask-gemini',
        group: 'Quick Actions',
        title: 'Ask Gemini AI',
        subtitle: 'Open Gemini procurement workspace for bid & eligibility analysis',
        hint: 'AI',
        keywords: 'ask gemini ai chat assistant summarize bid',
        icon: <Sparkles size={15} />,
        onSelect: () => {
          onNavigate('gemini');
          onClose();
        },
      },
      {
        id: 'action-open-appearance',
        group: 'Quick Actions',
        title: 'Open Appearance & Themes',
        subtitle: 'Customize design system, glass intensity, density & contrast',
        hint: 'Themes',
        keywords: 'open appearance themes design system glass typography',
        icon: <Palette size={15} />,
        onSelect: () => {
          onNavigate('appearance');
          onClose();
        },
      },
    ];

    for (const action of actions) {
      const hay = `${action.title} ${action.subtitle} ${action.keywords}`.toLowerCase();
      if (matchesAll(hay)) {
        results.push(action);
      }
    }

    return results;
  }, [
    query,
    tenders,
    currentRoute,
    resolvedColorMode,
    districtTenderCounts,
    onNavigate,
    onOpenTender,
    onToggleColorMode,
    onClose,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const activeEl = itemRefs.current[selectedIndex];
    activeEl?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedIndex, open]);

  if (!open) return null;

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    entries: items
      .map((item, flatIndex) => ({ item, flatIndex }))
      .filter((entry) => entry.item.group === group),
  })).filter((section) => section.entries.length > 0);

  const safeSelectedIndex = items.length > 0 ? Math.min(selectedIndex, items.length - 1) : -1;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length === 0) return;
      setSelectedIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length === 0) return;
      setSelectedIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (safeSelectedIndex >= 0 && items[safeSelectedIndex]) {
        items[safeSelectedIndex].onSelect();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <div
      className="cmd-palette-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="cmd-palette surface-elevated popover-in"
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
        onKeyDown={handleKeyDown}
      >
        <div className="cmd-palette-header">
          <Search size={16} aria-hidden="true" style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            className="cmd-palette-input"
            aria-label="Search commands, tenders, districts, and actions"
            placeholder="Jump to a view, tender, Sri Lankan district, or action..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Clear search query"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              style={{ width: 28, height: 28, minHeight: 28 }}
            >
              <X size={14} />
            </button>
          )}
          <kbd className="cmd-palette-kbd">Esc</kbd>
        </div>

        <div className="cmd-palette-list" role="listbox" aria-label="Command palette results">
          {grouped.length === 0 ? (
            <div className="cmd-palette-empty">
              No views, tenders, districts, or actions matched &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="cmd-palette-section">
                <div className="cmd-palette-group">{section.group}</div>
                {section.entries.map(({ item, flatIndex }) => {
                  const isSelected = flatIndex === safeSelectedIndex;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        itemRefs.current[flatIndex] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`cmd-palette-item ${isSelected ? 'is-selected' : ''}`}
                      onMouseEnter={() => setSelectedIndex(flatIndex)}
                      onClick={() => item.onSelect()}
                    >
                      <span className="cmd-palette-item-icon" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="cmd-palette-item-body">
                        <span className="cmd-palette-item-title">{item.title}</span>
                        <span className="cmd-palette-item-subtitle">{item.subtitle}</span>
                      </span>
                      {item.hint && <span className="cmd-palette-item-hint">{item.hint}</span>}
                      {isSelected && (
                        <CornerDownLeft
                          size={13}
                          aria-hidden="true"
                          style={{ opacity: 0.85, flexShrink: 0 }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="cmd-palette-footer">
          <span className="cmd-palette-footer-hints">
            <span>
              <kbd className="cmd-palette-kbd">↑</kbd>
              <kbd className="cmd-palette-kbd">↓</kbd> Navigate
            </span>
            <span>
              <kbd className="cmd-palette-kbd">↵</kbd> Open
            </span>
            <span>
              <kbd className="cmd-palette-kbd">Esc</kbd> Close
            </span>
          </span>
          <span className="cmd-palette-footer-count">{items.length} results</span>
        </div>
      </div>
    </div>
  );
}
