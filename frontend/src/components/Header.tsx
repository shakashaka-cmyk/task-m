import { useState } from "react";
import Menu from "./Menu";

type Props = {
  isLoggedIn: boolean;
  onLogout: () => void;
};

function Header({ isLoggedIn, onLogout }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className="app-header">
        {isLoggedIn && (
          <button
            className="menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="メニューを開く"
          >
            ≡
          </button>
        )}
        <h1 className="app-logo">
          Task-<span className="app-logo-accent">m</span>
        </h1>
      </header>

      {isLoggedIn && menuOpen && (
        <Menu onClose={() => setMenuOpen(false)} onLogout={onLogout} />
      )}
    </>
  );
}

export default Header;