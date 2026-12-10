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

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
