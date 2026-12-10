import { Accessibility } from 'lucide-react';
import { Link } from 'react-router';

export default function Brand({ onClick }) {
  return (
    <Link
      to="/"
      className="brand"
      aria-label="AccessAble home"
      onClick={onClick}
    >
      <span className="brand-mark">
        <Accessibility size={23} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span>AccessAble</span>
    </Link>
  );
}
