import { CircleCheck, CircleHelp, CircleX } from 'lucide-react';

const indicators = {
  available: { label: 'Available', Icon: CircleCheck },
  unavailable: { label: 'Unavailable', Icon: CircleX },
  unknown: { label: 'Unknown', Icon: CircleHelp },
};

export default function AccessibilityStatus({ status }) {
  const state = Object.hasOwn(indicators, status) ? status : 'unknown';
  const { label, Icon } = indicators[state];

  return (
    <span className={`accessibility-status accessibility-status--${state}`}>
      <Icon size={15} aria-hidden="true" />
      {label}
    </span>
  );
}
