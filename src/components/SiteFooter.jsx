export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>© <span id="year">{new Date().getFullYear()}</span> ARVA · Валентина. Music of stones.</p>
    </footer>
  );
}
