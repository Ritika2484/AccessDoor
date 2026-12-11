import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router';
import { ApiError } from '../services/api.js';
import { afterAuthPath } from '../services/authNavigation.js';
import { useAuth } from '../services/useAuth.js';
import Button from './ui/Button.jsx';
import { ErrorState } from './ui/Feedback.jsx';
import { Input } from './ui/Fields.jsx';
import PasswordInput from './ui/PasswordInput.jsx';
import { Card } from './ui/Surfaces.jsx';

function formError(error) {
  const fields = {};
  for (const issue of error.details ?? []) {
    const [section, field] = issue.path ?? [];
    if (
      section === 'body' &&
      ['name', 'email', 'password'].includes(field) &&
      !fields[field]
    ) {
      fields[field] = issue.message;
    }
  }

  return {
    fields,
    message: Object.keys(fields).length
      ? 'Check the highlighted fields and try again.'
      : error instanceof ApiError
        ? error.message
        : 'We could not connect. Please try again.',
  };
}

export default function CredentialsPage({ mode }) {
  const { user, notice, authenticate } = useAuth();
  const { state } = useLocation();
  const activeSubmission = useRef(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(null);
  const registering = mode === 'register';
  const destination = afterAuthPath(state?.from);

  useEffect(() => () => activeSubmission.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    if (activeSubmission.current) return;

    const form = event.currentTarget;
    const controller = new AbortController();
    activeSubmission.current = controller;
    setFailure(null);
    setPending(true);

    try {
      await authenticate(
        mode,
        Object.fromEntries(new FormData(form)),
        controller.signal,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        const result = formError(error);
        setFailure(result);
        const [firstInvalid] = Object.keys(result.fields);
        if (firstInvalid) form.elements.namedItem(firstInvalid)?.focus();
      }
    } finally {
      activeSubmission.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  if (user) return <Navigate to={destination} replace />;

  return (
    <section className="subpage section" aria-labelledby="credentials-title">
      <div className="container narrow-layout">
        <Card className="form-card">
          <div className="page-heading">
            <h1 id="credentials-title">
              {registering
                ? 'Create an AccessAble account'
                : 'Sign in to AccessAble'}
            </h1>
            <p>
              {registering
                ? 'Join the community and share what you learn about accessible places.'
                : 'Open your profile or share a new place with the community.'}
            </p>
          </div>
          {!registering && notice === 'expired' && (
            <p className="auth-notice" role="status">
              Your session ended. Sign in again to continue.
            </p>
          )}
          {!registering && notice === 'signed-out' && (
            <p className="auth-notice" role="status">
              You’re signed out.
            </p>
          )}
          {failure && <ErrorState>{failure.message}</ErrorState>}
          <form onSubmit={submit} className="form-stack" aria-busy={pending}>
            {registering && (
              <Input
                label="Name"
                name="name"
                autoComplete="name"
                maxLength={100}
                error={failure?.fields.name}
                required
              />
            )}
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="username"
              error={failure?.fields.email}
              required
            />
            <PasswordInput
              autoComplete={registering ? 'new-password' : 'current-password'}
              minLength={registering ? 12 : undefined}
              hint={registering ? 'Use at least 12 characters.' : undefined}
              error={failure?.fields.password}
              required
            />
            <Button type="submit" disabled={pending}>
              {registering ? 'Create account' : 'Sign In'}
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </form>
          <p className="auth-pending" role="status">
            {pending &&
              (registering ? 'Creating your account…' : 'Signing in…')}
          </p>
          <p className="auth-switch">
            {registering ? 'Already have an account? ' : 'New to AccessAble? '}
            <Link to={registering ? '/sign-in' : '/register'} state={state}>
              {registering ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </Card>
      </div>
    </section>
  );
}
