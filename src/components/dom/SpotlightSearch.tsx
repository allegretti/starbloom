import React, { useState, useRef } from 'react';

export interface SpotlightResult {
  type: 'package' | 'script' | 'file' | 'folder';
  name: string;
  path?: string;
  command?: string;
  ref?: string;
}

export function SpotlightSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SpotlightResult[]>([]);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Toggle search box open/close
  const toggle = () => {
    setOpen(!open);
    if (open && inputRef.current) {
      inputRef.current.blur();
    } else if (!open && inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value.trim();
    setQuery(q);

    if (!q) {
      setResults([]);
      return;
    }

    // Busca fuzzy sobre nomes de pacotes, scripts e arquivos
    const lowerQ = q.toLowerCase();
    const filtered: SpotlightResult[] = [];

    // Simulação: busca em pacotes, scripts e folders conhecidos
    const mockPackages = ['lodash', 'react', 'express', 'next', 'typescript'];
    const mockScripts = ['dev', 'build', 'start', 'test'];
    const mockFolders = ['src', 'components', 'config', 'scripts'];

    for (const pkg of mockPackages) {
      if (pkg.toLowerCase().includes(lowerQ)) {
        filtered.push({ type: 'package', name: pkg });
      }
    }
    for (const script of mockScripts) {
      if (script.toLowerCase().includes(lowerQ)) {
        filtered.push({ type: 'script', name: script, command: `yarn run ${script}` });
      }
    }
    for (const folder of mockFolders) {
      if (folder.toLowerCase().includes(lowerQ)) {
        filtered.push({ type: 'folder', name: folder });
      }
    }

    setResults(filtered);
  };

  const handleSelect = (result: SpotlightResult) => {
    setOpen(false);
    setQuery('');

    // Dispatch event based on result type
    let eventDetail: any = {};
    switch (result.type) {
      case 'package':
        eventDetail = { type: 'package', name: result.name };
        window.dispatchEvent(new CustomEvent('grove:inspect', { detail: eventDetail }));
        break;
      case 'script':
        eventDetail = { type: 'script', name: result.name, command: result.command };
        window.dispatchEvent(new CustomEvent('grove:inspect', { detail: eventDetail }));
        break;
      case 'folder':
        eventDetail = { type: 'folder', name: result.name };
        // Could dispatch grove:togglefolder or similar
        break;
    }
  };

  return (
    <div
      className='spotlight-search'
      onClick={(e) => e.stopPropagation()}
    >
      <div className='spotlight-search-overlay' onClick={() => setOpen(false)} />
      <div className='spotlight-search-box'>
        <input
          ref={inputRef}
          type='text'
          placeholder='⌘K para buscar...'
          value={query}
          onChange={handleSearch}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              toggle();
            }
            if (e.key === 'Enter' && query.trim()) {
              handleSelect(results[0] || { type: 'package', name: query });
            }
          }}
          autoFocus={open}
          aria-label='Spotlight search'
        />
        {open && (
          <span
            className='spotlight-close'
            onClick={() => toggle()}
            role='button'
            aria-label='Close search'
          >
            ×
          </span>
        )}
        {results.length > 0 && (
          <div className='spotlight-results'>
            {results.map((result, index) => (
              <div
                key={result.name}
                className='spotlight-result'
                onClick={() => handleSelect(result)}
              >
                <span className='spotlight-type'>{result.type}</span>
                <span className='spotlight-name'>{result.name}</span>
                {result.command && <span className='spotlight-command'>• {result.command}</span>}
              </div>
            ))}
          </div>
        )}
        {results.length === 0 && open && (
          <p className='spotlight-no-results'>Nenhum resultado encontrado</p>
        )}
      </div>
    </div>
  );
}