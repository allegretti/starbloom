import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LanguageSelector, { LOCALE_FLAGS } from './LanguageSelector';
import { I18nProvider } from '@/i18n/I18nContext';

describe('LanguageSelector', () => {
  it('renders flag of current locale and tooltip', () => {
    render(
      <I18nProvider>
        <LanguageSelector />
      </I18nProvider>,
    );

    const button = screen.getByTestId('language-selector');
    expect(button).toBeDefined();
    expect(button.getAttribute('title')).toBe('English');
    expect(button.textContent).toContain(LOCALE_FLAGS.en);
  });

  it('opens rich dropdown with flags and options on click', () => {
    render(
      <I18nProvider>
        <LanguageSelector />
      </I18nProvider>,
    );

    const button = screen.getByTestId('language-selector');
    fireEvent.click(button);

    // Dropdown is open
    expect(screen.getByTestId('language-dropdown')).toBeDefined();
    expect(screen.getByText('Language')).toBeDefined();

    // Contains options with native names
    expect(screen.getByText('Português')).toBeDefined();
    expect(screen.getByText('Español')).toBeDefined();
    expect(screen.getByText('Deutsch')).toBeDefined();
    expect(screen.getByText('Italiano')).toBeDefined();

    // Select Portuguese
    const ptOption = screen.getByTestId('language-option-pt');
    fireEvent.click(ptOption);

    // Dropdown closes after selection
    expect(screen.queryByTestId('language-dropdown')).toBeNull();
    // Button now shows Brazilian flag
    expect(button.textContent).toContain(LOCALE_FLAGS.pt);
  });

  it('closes dropdown on Escape key', () => {
    render(
      <I18nProvider>
        <LanguageSelector />
      </I18nProvider>,
    );

    const button = screen.getByTestId('language-selector');
    fireEvent.click(button);
    expect(screen.getByTestId('language-dropdown')).toBeDefined();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('language-dropdown')).toBeNull();
  });
});
