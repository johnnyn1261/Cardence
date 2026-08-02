import '../styles/footer.css';

export default function Footer() {
  return (
    <footer className="app-footer">
      <div className="app-footer__content">
        <span>© {new Date().getFullYear()} Cardence. All rights reserved.</span>
      </div>
    </footer>
  );
}
