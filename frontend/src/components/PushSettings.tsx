import { useEffect, useState } from "react";
import { disablePush, enablePush, isPushEnabled, isPushSupported } from "../push";

function PushSettings() {
  const [enabled, setEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // 画面が開いたとき、この端末が登録済みかを調べる
  useEffect(() => {
    isPushEnabled().then(setEnabled).catch(console.error);
  }, []);

  const handleToggle = async () => {
    setMessage("");
    setSaving(true);
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
        setMessage("この端末の通知を止めました");
      } else {
        await enablePush();
        setEnabled(true);
        setMessage("この端末を登録しました");
      }
    } catch (error) {
      console.error(error);
      setMessage(error instanceof Error ? error.message : "変更に失敗しました");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="push-settings">
      <p className="settings-heading">プッシュ通知</p>

      {isPushSupported() ? (
        <>
          <p className="settings-note">
            今日が期限の、未完了の課題の数を送ります。受け取りたい端末ごとに、登録が必要です。
          </p>
          <button
            type="button"
            className={enabled ? "menu-item menu-item-sub" : "menu-item"}
            onClick={handleToggle}
            disabled={saving}
          >
            {saving
              ? "変更中..."
              : enabled
                ? "この端末の通知を止める"
                : "この端末で通知を受け取る"}
          </button>
        </>
      ) : (
        <p className="settings-note">
          このブラウザでは使えません。iPhone の場合は、ホーム画面に追加してから開いてください。
        </p>
      )}

      {message && <p className="settings-message">{message}</p>}
    </section>
  );
}

export default PushSettings;
