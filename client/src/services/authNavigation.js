export function requestedPath({ pathname, search, hash }) {
  return `${pathname}${search}${hash}`;
}

export function afterAuthPath(value) {
  if (typeof value !== 'string' || !/^\/(?![/\\])/.test(value))
    return '/profile';

  try {
    const target = new URL(value, window.location.origin);
    const path = target.pathname.toLowerCase().replace(/\/+$/, '');
    if (
      target.origin === window.location.origin &&
      path !== '/sign-in' &&
      path !== '/register'
    ) {
      return requestedPath(target);
    }
  } catch {
    return '/profile';
  }

  return '/profile';
}
