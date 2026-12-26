import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CrawlPromisePage } from '../src/pages/CrawlPromisePage';
import { AiSettingsPage } from '../src/pages/AiSettingsPage';
import { GeminiChatPage } from '../src/pages/GeminiChatPage';

describe('Tender LK v1.1 New UI Views', () => {
  it('renders CrawlPromisePage with Crawl PROMISe Now controls, Android APK, Apple Shortcut, and Manual Fallback', () => {
    render(
      <CrawlPromisePage
        existingTenders={[]}
        localCrawledTenders={[]}
        crawlHistory={[]}
        onSaveLocalRecords={vi.fn()}
        onSaveCrawlRun={vi.fn()}
        onOpenDashboard={vi.fn()}
        onOpenGeminiChat={vi.fn()}
        onOpenAiSettings={vi.fn()}
        onOpenImportModal={vi.fn()}
        onToast={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: /Crawl PROMISe Now/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Download Android APK/i })).toHaveAttribute(
      'href',
      expect.stringContaining('github.com/jayasahan/tender-lk/releases'),
    );
    expect(screen.getByRole('link', { name: /Launch Shortcut/i })).toHaveAttribute(
      'href',
      expect.stringContaining('shortcuts://run-shortcut'),
    );
    expect(screen.getByRole('button', { name: /Manual HTML \/ CSV \/ JSON Import/i })).toBeInTheDocument();
  });

  it('renders AiSettingsPage with masked key input, show/hide toggle, AI Studio link, and free-tier models', () => {
    render(
      <AiSettingsPage
        onOpenChat={vi.fn()}
        onToast={vi.fn()}
        onKeyChanged={vi.fn()}
      />,
    );

    const input = screen.getByLabelText(/Google AI Studio API key/i) as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: /Show API key/i }));
    expect(input.type).toBe('text');

    expect(screen.getByRole('link', { name: /Create Free AI Studio Key/i })).toHaveAttribute(
      'href',
      'https://aistudio.google.com/apikey',
    );
    expect(screen.getByText(/Gemini Helium \(Recommended\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Gemini 3.5 Flash-Lite \(Fastest\)/i)).toBeInTheDocument();
  });

  it('renders GeminiChatPage with BYOK prompt, scope selector, and Gemini AI Pro Web Handoff fallback', () => {
    render(
      <GeminiChatPage
        tenders={[]}
        userStates={{}}
        activeProfile={null}
        chatHistory={[]}
        onAddChatMessage={vi.fn()}
        onClearChat={vi.fn()}
        onOpenTender={vi.fn()}
        onOpenAiSettings={vi.fn()}
        onOpenWebHandoff={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: /Gemini Procurement Intelligence/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gemini AI Pro Web Handoff/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Chat knowledge scope/i)).toBeInTheDocument();
  });
});
