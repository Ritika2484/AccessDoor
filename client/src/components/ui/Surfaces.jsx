export function Card({
  as: Element = 'div',
  children,
  className = '',
  ...props
}) {
  return (
    <Element className={`card ${className}`} {...props}>
      {children}
    </Element>
  );
}

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span className={`badge badge--${tone} ${className}`}>{children}</span>
  );
}
