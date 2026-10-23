export interface TimeMachineCommitDetail {
  sha: string;
  authorName?: string;
  authorEmail?: string;
  message?: string;
  date?: string;
}

export interface TimeMachineToggleDetail {
  active?: boolean;
}

export interface TimeMachineScanDetail {
  sha: string;
  status: 'loading' | 'ready' | 'error' | 'idle';
}
