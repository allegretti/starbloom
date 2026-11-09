import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, useTranslation } from './I18nContext';
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, detectLocale, isLocale, readStoredLocale, translate } from './index';

function Probe() {
  const { locale, setLocale, resetLocale, t } = useTranslation();
  return (
    <div>
      <span data-testid='locale'>{locale}</span>
      <span data-testid='project'>{t('nav.project')}</span>
      <span data-testid='greeting'>{t('header.searchPlaceholder')}</span>
      <span data-testid='files'>{t('inspector.filesCount', { count: 3 })}</span>
      <span data-testid='file'>{t('inspector.filesCount', { count: 1 })}</span>
      <button type='button' onClick={() => setLocale('de')}>
        switch
      </button>
      <button type='button' onClick={resetLocale}>
        reset
      </button>
    </div>
  );
}

describe('translate', () => {
  it('interpolates named placeholders', () => {
    expect(translate('en', 'file.title', { path: 'src/index.ts' })).toBe('File: src/index.ts');
  });

  it('selects the singular/plural variant from count', () => {
    expect(translate('en', 'inspector.filesCount', { count: 1 })).toBe('1 file');
    expect(translate('en', 'inspector.filesCount', { count: 5 })).toBe('5 files');
  });

  it('translates into every shipped locale', () => {
    expect(translate('pt', 'nav.project')).toBe('Projeto');
    expect(translate('de', 'nav.project')).toBe('Projekt');
    expect(translate('it', 'nav.project')).toBe('Progetto');
    expect(translate('es', 'nav.project')).toBe('Proyecto');
  });
});

describe('locale helpers', () => {
  it('recognises supported locales', () => {
    expect(isLocale('pt')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it('maps regional browser languages to their base locale', () => {
    const spy = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR', 'en-US']);
    expect(detectLocale()).toBe('pt');
    spy.mockRestore();
  });

  it('falls back to English for unsupported browser languages', () => {
    const spy = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-FR']);
    expect(detectLocale()).toBe(DEFAULT_LOCALE);
    spy.mockRestore();
  });

  it('reads only valid persisted locales', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'es');
    expect(readStoredLocale()).toBe('es');
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'klingon');
    expect(readStoredLocale()).toBeNull();
  });
});

describe('I18nProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = '';
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders English without a provider (test-safe fallback)', () => {
    render(<Probe />);
    expect(screen.getByTestId('project').textContent).toBe('Project');
    expect(screen.getByTestId('locale').textContent).toBe('en');
  });

  it('switches locale, translates and updates <html lang>', async () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByTestId('project').textContent).toBe('Project');

    fireEvent.click(screen.getByRole('button', { name: 'switch' }));

    await waitFor(() => expect(screen.getByTestId('project').textContent).toBe('Projekt'));
    expect(screen.getByTestId('locale').textContent).toBe('de');
    expect(document.documentElement.lang).toBe('de');
  });

  it('persists the explicit choice to localStorage', async () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'switch' }));

    await waitFor(() => expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('de'));
  });

  it('restores a persisted locale on mount', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'es');

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('project').textContent).toBe('Proyecto'));
    expect(screen.getByTestId('locale').textContent).toBe('es');
  });

  it('resets to the browser locale without persisting an explicit choice', async () => {
    const languages = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR']);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'de');

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('locale').textContent).toBe('de'));

    fireEvent.click(screen.getByRole('button', { name: 'reset' }));

    await waitFor(() => expect(screen.getByTestId('locale').textContent).toBe('pt'));
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull();
    languages.mockRestore();
  });
});
