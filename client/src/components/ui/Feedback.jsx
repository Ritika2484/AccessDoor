import { CircleAlert, MapPinOff } from 'lucide-react';
import Button from './Button.jsx';
import { Card } from './Surfaces.jsx';

export function Skeleton() {
  return (
    <Card className="place-skeleton" aria-hidden="true">
      <div className="skeleton skeleton-photo" />
      <div className="skeleton-copy">
        <div className="skeleton skeleton-short" />
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
      </div>
    </Card>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state" role="status">
      <MapPinOff aria-hidden="true" size={26} />
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function ErrorState({ children, onRetry }) {
  return (
    <div className="error-state">
      <p role="alert">
        <CircleAlert aria-hidden="true" size={18} />
        {children}
      </p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
