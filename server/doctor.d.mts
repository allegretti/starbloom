import type { BinaryInfo } from './toolchain.mjs';

export interface DoctorCheck {
  id: 'node' | 'git' | 'ffmpeg' | 'chromium' | 'build';
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
  hint?: string;
}

export interface DoctorObservations {
  nodeVersion: string;
  nodeRange: string;
  git: BinaryInfo;
  ffmpegPath: string | null;
  chromePath: string | null;
  buildVersion: string | null;
  packageVersion: string;
}

export function buildDoctorChecks(observations: DoctorObservations): DoctorCheck[];
export function collectDoctorChecks(
  pkg: { version: string; engines: { node: string } },
  options?: { chromePath?: string },
): Promise<DoctorCheck[]>;
export function doctorExitCode(checks: DoctorCheck[]): 0 | 1;
export function formatDoctorReport(checks: DoctorCheck[]): string;
