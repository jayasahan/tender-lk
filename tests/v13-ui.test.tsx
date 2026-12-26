import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppearanceSettingsPage } from '../src/pages/AppearanceSettingsPage';
import { DownloadsDevicesPage } from '../src/pages/DownloadsDevicesPage';
import { DEFAULT_APPEARANCE } from '../src/lib/themeEngine';

describe('Tender LK v1.3 UI — Glass Intensity & Unified Downloads & Devices Page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Glass Intensity controls (Subtle, Balanced, Enhanced) in AppearanceSettingsPage', () => {
    const onUpdate = vi.fn();
    render(
      <AppearanceSettingsPage
        appearance={{ ...DEFAULT_APPEARANCE }}
        onUpdateAppearance={onUpdate}
        onResetAppearance={() => undefined}
        onNavigate={() => undefined}
      />,
    );

    expect(screen.getByTestId('glass-intensity-subtle')).toBeInTheDocument();
    expect(screen.getByTestId('glass-intensity-balanced')).toBeInTheDocument();
    expect(screen.getByTestId('glass-intensity-enhanced')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('glass-intensity-balanced'));
    expect(onUpdate).toHaveBeenCalledWith({ glassIntensity: 'balanced' });
  });

  it('renders DownloadsDevicesPage with all 4 platforms and live v1.3.1 GitHub Release artifact links', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          tag_name: 'v1.3.1',
          name: 'Tender LK v1.3.1',
          published_at: '2026-12-26T12:00:00Z',
          html_url: 'https://github.com/jayasahan/tender-lk/releases/tag/v1.3.1',
          assets: [
            {
              name: 'TenderLK-Setup-x64.exe',
              size: 84_000_000,
              browser_download_url: 'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-Setup-x64.exe',
            },
            {
              name: 'TenderLK-Portable-x64.exe',
              size: 83_000_000,
              browser_download_url: 'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-Portable-x64.exe',
            },
            {
              name: 'TenderLK-Windows-x64.zip',
              size: 112_000_000,
              browser_download_url: 'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-Windows-x64.zip',
            },
            {
              name: 'TenderLK-android.apk',
              size: 5_400_000,
              browser_download_url: 'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-android.apk',
            },
            {
              name: 'SHA256SUMS.txt',
              size: 512,
              browser_download_url: 'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/SHA256SUMS.txt',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(
      <DownloadsDevicesPage
        canInstallPwa={false}
        onInstallPwa={() => undefined}
        onNavigate={() => undefined}
        onToast={() => undefined}
      />,
    );

    expect(screen.getByTestId('downloads-card-windows')).toBeInTheDocument();
    expect(screen.getByTestId('downloads-card-macos')).toBeInTheDocument();
    expect(screen.getByTestId('downloads-card-ios')).toBeInTheDocument();
    expect(screen.getByTestId('downloads-card-android')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('download-windows-exe')).toHaveAttribute(
        'href',
        'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-Setup-x64.exe',
      );
      expect(screen.getByTestId('download-windows-portable')).toHaveAttribute(
        'href',
        'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-Portable-x64.exe',
      );
      expect(screen.getByTestId('download-windows-zip')).toHaveAttribute(
        'href',
        'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-Windows-x64.zip',
      );
      expect(screen.getByTestId('download-android-apk')).toHaveAttribute(
        'href',
        'https://github.com/jayasahan/tender-lk/releases/download/v1.3.1/TenderLK-android.apk',
      );
    });
  });
});
