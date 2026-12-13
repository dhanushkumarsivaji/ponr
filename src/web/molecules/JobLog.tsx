import type { JSX } from 'react';
import type { JobState } from '../lib/api';

export function JobLog({ job, error, busy }: { job: JobState | null; error: string | null; busy: boolean }): JSX.Element | null {
  if (!job && !error && !busy) return null;
  const failed = error ?? (job?.status === 'failed' ? job.error ?? 'failed' : null);
  return (
    <div className={`joblog${failed ? ' joblog-bad' : ''}`} role={failed ? 'alert' : 'status'} aria-live="polite">
      <div className="joblog-head">{busy ? 'Working on this step…' : failed ? 'This step needs attention' : 'Step complete'}</div>
      {failed ? <p className="joblog-err">The action couldn’t be completed. Review the technical details or check the setup and try again.</p> : null}
      {(job?.lines.length || failed) ? <details><summary>Advanced details</summary>{job?.lines.length ? <pre>{job.lines.join('\n')}</pre> : null}{failed ? <pre className="joblog-err">{failed}</pre> : null}</details> : null}
    </div>
  );
}
