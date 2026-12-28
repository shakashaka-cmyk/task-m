import { useEffect, useState } from "react";
import NotificationSettings from "./NotificationSettings";
import PushSettings from "./PushSettings";

type Props = {
  onClose: () => void;
  onLogout: () => void;
};

type MenuView = "main" | "settings";

function Menu({ onClose, onLogout }: Props) {
  const [view, setView] = useState<MenuView>("main");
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

        {view === "main" ? (
          <>
            <div className="menu-user">
              <p className="menu-user-label">ユーザー名</p>
              <p className="menu-user-name">{username}</p>
            </div>

            <button className="menu-item" onClick={() => setView("settings")}>
              通知設定
            </button>
            <button className="menu-item menu-item-sub" onClick={handleLogout}>
              ログアウト
            </button>
          </>
        ) : (
          <>
            <button type="button" className="settings-back" onClick={() => setView("main")}>
              ← 戻る
            </button>
            <p className="menu-title settings-title">通知設定</p>

            {/* メールは入力の手間が多いので、ボタン1つで済むプッシュを先に見せる */}
            <PushSettings />
            <NotificationSettings />
          </>
        )}
      </nav>
    </div>
  );
}

export default Menu;