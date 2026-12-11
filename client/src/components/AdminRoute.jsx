import { ShieldAlert } from 'lucide-react';
import { Outlet } from 'react-router';
import { useAuth } from '../services/useAuth.js';
import Button from './ui/Button.jsx';

export default function AdminRoute() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <Outlet />;

  return (
    <section className="subpage section" aria-labelledby="access-denied-title">
      <div className="container page-heading">
        <span className="step-icon">
          <ShieldAlert size={24} aria-hidden="true" />
        </span>
        <h1 id="access-denied-title">Administrator access required</h1>
        <p>The moderation queue is available to AccessAble administrators.</p>
        <Button className="account-action" to="/profile">
          Back to your profile
        </Button>
      </div>
    </section>
  );
}
