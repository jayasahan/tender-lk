import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AppearanceSettingsPage } from '../src/pages/AppearanceSettingsPage';
import { CrawlPromisePage } from '../src/pages/CrawlPromisePage';
import { DEFAULT_APPEARANCE, type AppearanceSettings } from '../src/lib/themeEngine';
import type { CrawlRunTelemetry } from '../src/types/tender';

describe('Tender LK v1.2 UI — Appearance & Themes + Compact Crawler Telemetry', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders all 6 selectable theme preview cards and fires callbacks on interaction', () => {
    const onUpdate = vi.fn();
    const onReset = vi.fn();
    const appearance: AppearanceSettings = { ...DEFAULT_APPEARANCE };

    render(
      <AppearanceSettingsPage
        appearance={appearance}
        onUpdateAppearance={onUpdate}
        onResetAppearance={onReset}
        onNavigate={() => undefined}
      />,
    );

    expect(screen.getByTestId('theme-card-swiss-brutalism')).toBeInTheDocument();
    expect(screen.getByTestId('theme-card-apple-liquid-glass')).toBeInTheDocument();
    expect(screen.getByTestId('theme-card-material-3-expressive')).toBeInTheDocument();
    expect(screen.getByTestId('theme-card-minimal-linear')).toBeInTheDocument();
    expect(screen.getByTestId('theme-card-fluent-2')).toBeInTheDocument();
    expect(screen.getByTestId('theme-card-editorial-newspaper')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('theme-card-editorial-newspaper'));
    expect(onUpdate).toHaveBeenCalledWith({
      designSystem: 'editorial-newspaper',
      explicitThemeChoice: true,
    });

    fireEvent.click(screen.getByTestId('color-mode-dark'));
    expect(onUpdate).toHaveBeenCalledWith({ colorMode: 'dark' });

    fireEvent.click(screen.getByTestId('density-compact'));
    expect(onUpdate).toHaveBeenCalledWith({ density: 'compact' });

    fireEvent.click(screen.getByTestId('toggle-reduced-transparency'));
    expect(onUpdate).toHaveBeenCalledWith({ reducedTransparency: true });

    fireEvent.click(screen.getByTestId('reset-appearance-btn'));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('hides zero-value telemetry stat cards when 0 pages were fetched and displays compact recovery guidance', () => {
    const failedRun: CrawlRunTelemetry = {
      id: 'crawl-fail-1',
      source: 'promise-lk',
      method: 'direct-pwa-cors',
      startedAt: '2026-12-26T08:00:00Z',
      completedAt: '2026-12-26T08:00:02Z',
      status: 'error',
      state: 'unsupported-method',
      failureCategory: 'browser-unsupported',
      summaryMessage: 'Direct browser crawling is unsupported for promise.lk in this web browser.',
      recommendedAction: 'Use the Tender LK Android APK or Manual Import.',
      diagnostics: ['ERROR https://www.promise.lk/: Failed to fetch'],
      pagesProcessed: 0,
      noticesDiscovered: 0,
      newRecords: 0,
      updatedRecords: 0,
      duplicateRecords: 0,
      attachmentsProcessed: 0,
      warnings: [],
      errors: ['Failed to fetch'],
      syncStatus: 'not-synced',
    };

    render(
      <CrawlPromisePage
        existingTenders={[]}
        localCrawledTenders={[]}
        crawlHistory={[failedRun]}
        onSaveLocalRecords={async () => undefined}
        onSaveCrawlRun={async () => undefined}
        onOpenDashboard={() => undefined}
        onOpenGeminiChat={() => undefined}
        onOpenAiSettings={() => undefined}
        onOpenImportModal={() => undefined}
        onToast={() => undefined}
      />,
    );

    expect(screen.getByTestId('crawler-state-badge')).toHaveTextContent('Unsupported in browser');
    expect(screen.queryByTestId('crawler-stats-strip')).not.toBeInTheDocument();
    expect(screen.getByText(/Advanced Details & Technical Diagnostics/i)).toBeInTheDocument();
  });

  it('renders compact numeric stat strip when pages or notices were actually retrieved', () => {
    const okRun: CrawlRunTelemetry = {
      id: 'crawl-ok-1',
      source: 'promise-lk',
      method: 'android-native-capacitor',
      startedAt: '2026-12-26T08:00:00Z',
      completedAt: '2026-12-26T08:00:05Z',
      status: 'success',
      state: 'completed',
      summaryMessage: 'Collected 12 public PROMISe notices.',
      pagesProcessed: 3,
      noticesDiscovered: 12,
      newRecords: 4,
      updatedRecords: 1,
      duplicateRecords: 7,
      attachmentsProcessed: 5,
      warnings: [],
      errors: [],
      syncStatus: 'local-only',
    };

    render(
      <CrawlPromisePage
        existingTenders={[]}
        localCrawledTenders={[]}
        crawlHistory={[okRun]}
        onSaveLocalRecords={async () => undefined}
        onSaveCrawlRun={async () => undefined}
        onOpenDashboard={() => undefined}
        onOpenGeminiChat={() => undefined}
        onOpenAiSettings={() => undefined}
        onOpenImportModal={() => undefined}
        onToast={() => undefined}
      />,
    );

    expect(screen.getByTestId('crawler-state-badge')).toHaveTextContent('Completed');
    expect(screen.getByTestId('crawler-stats-strip')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });
});
