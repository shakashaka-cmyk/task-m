import { useEffect, useState } from "react";
import type { SyntheticEvent } from "react";
import { getSettings, updateSettings } from "../api";

type Props = {
  onBack: () => void;
};

function NotificationSettings({ onBack }: Props) {
  const [email, setEmail] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [time, setTime] = useState("08:00");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // 画面が開いたとき、今の設定をサーバーから読む
  useEffect(() => {
    const load = async () => {
      try {
        const s = await getSettings();
        setEmail(s.email);
        setEnabled(s.notify_enabled);
        setTime(s.notify_time);
      } catch (error) {
        console.error(error);
        setMessage("設定の取得に失敗しました");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();
    setMessage("");

    if (enabled && email.trim() === "") {
      setMessage("通知をオンにするには、メールアドレスが必要です");
      return;
    }

    setSaving(true);
    try {
      await updateSettings({
        email: email.trim(),
        notify_enabled: enabled,
        notify_time: time,
      });
      setMessage("保存しました");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存に失敗しました");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p>読み込み中...</p>;
  }

  return (
    <form className="settings-form" onSubmit={handleSubmit}>
      <button type="button" className="settings-back" onClick={onBack}>
        ← 戻る
      </button>
      <p className="menu-title">通知設定</p>

      <label className="settings-row">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        メール通知を受け取る
      </label>

      <label className="settings-row settings-column">
        メールアドレス
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="example@gmail.com"
        />
      </label>

      <label className="settings-row settings-column">
        通知する時刻(毎日)
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </label>

      <p className="settings-note">
        今日と明日が期限の、未完了の課題をまとめて送ります。該当する課題がない日は、送りません。
      </p>

      <button type="submit" className="menu-item" disabled={saving}>
        {saving ? "保存中..." : "保存"}
      </button>

      {message && <p className="settings-message">{message}</p>}
    </form>
  );
}

export default NotificationSettings;