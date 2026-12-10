import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import Button from '../components/ui/Button.jsx';
import { ErrorState } from '../components/ui/Feedback.jsx';
import { Input } from '../components/ui/Fields.jsx';
import { Card } from '../components/ui/Surfaces.jsx';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../services/useAuth.js';

export default function SignInPage() {
  const { session, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [registering, setRegistering] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const destination =
    location.state?.from === '/contribute' ? '/contribute' : '/explore';

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setPending(true);

    try {
      const account = await apiRequest(
        `/auth/${registering ? 'register' : 'login'}`,
        { body: fields },
      );
      signIn(account);
      navigate(destination, { replace: true });
    } catch (failure) {
      setError(
        failure.status
          ? failure.message
          : 'We could not connect. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="subpage section" aria-labelledby="sign-in-title">
      <div className="container narrow-layout">
        <Card className="form-card">
          <div className="page-heading">
            <h1 id="sign-in-title">
              {session
                ? 'You’re signed in'
                : registering
                  ? 'Join AccessAble'
                  : 'Sign in to AccessAble'}
            </h1>
            <p>
              {session
                ? `Signed in as ${session.user.name}.`
                : 'Your account lets you share places with the community.'}
            </p>
          </div>
          {session ? (
            <Button to={destination}>
              Continue <ArrowRight size={18} aria-hidden="true" />
            </Button>
          ) : (
            <>
              {error && <ErrorState>{error}</ErrorState>}
              <form
                key={registering}
                onSubmit={submit}
                className="form-stack"
                aria-busy={pending}
              >
                {registering && (
                  <Input
                    label="Name"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    required
                  />
                )}
                <Input
                  label="Email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                />
                <Input
                  label="Password"
                  name="password"
                  type="password"
                  autoComplete={
                    registering ? 'new-password' : 'current-password'
                  }
                  minLength={registering ? 12 : undefined}
                  hint={registering ? 'Use at least 12 characters.' : undefined}
                  required
                />
                <Button type="submit" disabled={pending}>
                  {pending
                    ? 'Please wait…'
                    : registering
                      ? 'Create account'
                      : 'Sign In'}
                  {!pending && <ArrowRight size={18} aria-hidden="true" />}
                </Button>
              </form>
              <Button
                variant="text"
                disabled={pending}
                onClick={() => {
                  setError('');
                  setRegistering(!registering);
                }}
              >
                {registering
                  ? 'Already have an account? Sign in'
                  : 'Create an account'}
              </Button>
            </>
          )}
        </Card>
      </div>
    </section>
  );
}
