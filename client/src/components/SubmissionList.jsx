import { CircleCheck, CircleHelp, CircleX, Clock3 } from 'lucide-react';
import { formatDate } from '../data/placePresentation.js';
import { Badge } from './ui/Surfaces.jsx';

const states = {
  pending: { label: 'Pending', Icon: Clock3 },
  verified: { label: 'Verified', tone: 'green', Icon: CircleCheck },
  rejected: { label: 'Rejected', Icon: CircleX },
  unknown: { label: 'Status unavailable', Icon: CircleHelp },
};

export function SubmissionStatus({ status }) {
  const { label, tone, Icon } = states[status] ?? states.unknown;
  return (
    <Badge tone={tone} className="submission-status">
      <Icon size={16} aria-hidden="true" /> {label}
    </Badge>
  );
}

export function SubmissionDates({ createdAt, moderatedAt }) {
  if (!createdAt && !moderatedAt) return null;

  return (
    <p className="submission-dates">
      {createdAt && (
        <>
          Submitted <time dateTime={createdAt}>{formatDate(createdAt)}</time>
        </>
      )}
      {moderatedAt && (
        <>
          {createdAt && ' · '}Reviewed{' '}
          <time dateTime={moderatedAt}>{formatDate(moderatedAt)}</time>
        </>
      )}
    </p>
  );
}
