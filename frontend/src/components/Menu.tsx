import { useEffect } from "react";

type Props = {
  onClose: () => void;
  onLogout: () => void;
};

function Menu({ onClose, onLogout }: Props) {
  const username = localStorage.getItem("username") ?? "不明";

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleLogout = () => {
    onLogout();
    onClose();
  };

  return (
    <div className="menu-overlay" onClick={onClose}>
      <nav className="menu-panel" onClick={(e) => e.stopPropagation()}>
        <div className="menu-panel-header">
          <p className="menu-title">メニュー</p>
          <button className="menu-close" onClick={onClose} aria-label="メニューを閉じる">
            ×
          </button>
        </div>

        <div className="menu-user">
          <p className="menu-user-label">ユーザー名</p>
          <p className="menu-user-name">{username}</p>
        </div>

        <button className="menu-item" onClick={handleLogout}>
          ログアウト
        </button>
      </nav>
    </div>
  );
}

export default Menu;