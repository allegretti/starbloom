import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuditModal } from './AuditModal';
import type { AuditReport } from '@/lib/auditTypes';

const mockReport: AuditReport = {
  ok: true,
  summary: {
    info: 0,
    low: 1,
    moderate: 2,
    high: 1,
    critical: 1,
    total: 5,
  },
  packages: {
    lodash: {
      packageName: 'lodash',
      highestSeverity: 'critical',
      advisories: [
        {
          id: 1,
          title: 'Code injection in template',
          severity: 'critical',
          cves: ['CVE-2026-4800'],
          url: 'https://github.com/advisories/GHSA-1',
          recommendation: 'Upgrade to 4.18.0',
          vulnerableVersions: '<4.18.0',
          patchedVersions: '>=4.18.0',
          overview: 'Code injection impact',
          paths: ['next>lodash'],
        },
      ],
      topLevelParents: ['next'],
    },
    minimatch: {
      packageName: 'minimatch',
      highestSeverity: 'high',
      advisories: [
        {
          id: 2,
          title: 'ReDoS in minimatch',
          severity: 'high',
          cves: ['CVE-2026-3000'],
          url: 'https://github.com/advisories/GHSA-2',
          recommendation: 'Upgrade to 3.1.2',
          vulnerableVersions: '<3.1.2',
          patchedVersions: '>=3.1.2',
          overview: 'Regex denial of service',
          paths: ['glob>minimatch'],
        },
      ],
      topLevelParents: ['glob'],
    },
    axios: {
      packageName: 'axios',
      highestSeverity: 'moderate',
      advisories: [
        {
          id: 3,
          title: 'SSRF in axios',
          severity: 'moderate',
          cves: ['CVE-2026-2000'],
          url: 'https://github.com/advisories/GHSA-3',
          recommendation: 'Upgrade to 1.7.0',
          vulnerableVersions: '<1.7.0',
          patchedVersions: '>=1.7.0',
          overview: 'SSRF bypass',
          paths: ['axios'],
        },
      ],
      topLevelParents: [],
    },
  },
  directDependencies: {
    next: {
      highestSeverity: 'critical',
      count: 1,
      vulnerablePackages: ['lodash'],
    },
  },
  timestamp: Date.now(),
};

describe('AuditModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<AuditModal isOpen={false} onClose={vi.fn()} auditReport={mockReport} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders modal with summary metrics and advisories when open', () => {
    render(<AuditModal isOpen={true} onClose={vi.fn()} auditReport={mockReport} />);

    expect(screen.getByText('Security Audit & Advisories')).toBeDefined();
    expect(screen.getByTestId('filter-critical').textContent).toContain('1');
    expect(screen.getByTestId('filter-high').textContent).toContain('1');
    expect(screen.getByTestId('filter-moderate').textContent).toContain('2');

    expect(screen.getByText('lodash')).toBeDefined();
    expect(screen.getByText('minimatch')).toBeDefined();
    expect(screen.getByText('axios')).toBeDefined();
  });

  it('filters by severity when clicking metric cards', () => {
    render(<AuditModal isOpen={true} onClose={vi.fn()} auditReport={mockReport} />);

    fireEvent.click(screen.getByTestId('filter-critical'));

    expect(screen.getByText('lodash')).toBeDefined();
    expect(screen.queryByText('minimatch')).toBeNull();
    expect(screen.queryByText('axios')).toBeNull();

    // Toggle off filter
    fireEvent.click(screen.getByTestId('filter-critical'));
    expect(screen.getByText('minimatch')).toBeDefined();
  });

  it('filters by search input for package name or CVE', () => {
    render(<AuditModal isOpen={true} onClose={vi.fn()} auditReport={mockReport} />);

    const searchInput = screen.getByTestId('audit-search-input');
    fireEvent.change(searchInput, { target: { value: 'CVE-2026-4800' } });

    expect(screen.getByText('lodash')).toBeDefined();
    expect(screen.queryByText('minimatch')).toBeNull();
  });

  it('dispatches grove:selectnode and closes on Focus 3D click', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    const onClose = vi.fn();

    render(<AuditModal isOpen={true} onClose={onClose} auditReport={mockReport} />);

    const focusBtn = screen.getByTestId('focus-node-lodash');
    fireEvent.click(focusBtn);

    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'grove:selectnode',
        detail: { nodeId: 'lodash' },
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('calls onRescan when clicking re-scan button', () => {
    const onRescan = vi.fn();
    render(<AuditModal isOpen={true} onClose={vi.fn()} auditReport={mockReport} onRescan={onRescan} />);

    fireEvent.click(screen.getByTestId('rescan-audit-button'));
    expect(onRescan).toHaveBeenCalled();
  });

  it('closes on Escape key press', () => {
    const onClose = vi.fn();
    render(<AuditModal isOpen={true} onClose={onClose} auditReport={mockReport} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
