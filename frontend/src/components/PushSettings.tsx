import { useState } from "react";
import { enablePush, isPushSupported } from "../push";

function PushSettings() {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const handleEnable = async () => {
    setMessage("");
    setSaving(true);
    try {
      await enablePush();
      setMessage("この端末を登録しました");
    } catch (error) {
      console.error(error);
      setMessage(error instanceof Error ? error.message : "登録に失敗しました");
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
          <button className="menu-item" onClick={handleEnable} disabled={saving}>
            {saving ? "登録中..." : "この端末で通知を受け取る"}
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
