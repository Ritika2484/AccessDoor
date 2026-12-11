import Button from './Button.jsx';

export default function Pagination({ label, page, hasNextPage, loadPage }) {
  if (page === 1 && !hasNextPage) return null;

  return (
    <nav className="account-actions" aria-label={label}>
      <Button
        variant="secondary"
        disabled={page === 1}
        onClick={() => loadPage(page - 1)}
      >
        Previous page
      </Button>
      <span>Page {page}</span>
      <Button
        variant="secondary"
        disabled={!hasNextPage}
        onClick={() => loadPage(page + 1)}
      >
        Next page
      </Button>
    </nav>
  );
}
