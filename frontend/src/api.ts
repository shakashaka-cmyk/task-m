import type { Task } from "./task";


export async function getTasks() : Promise<Task[]> {

    const response =
    await fetch("/tasks", {
    headers: {
        "Authorization": "Bearer " + getToken()
    }
})

    if (!response.ok) {
        throw new Error("タスク取得失敗");
    }

    const data: Task[] = await response.json();
    return data ?? [];
}

export async function deleteTask(id: number) {
    const response = await fetch(
        "/tasks/" + id,
         {
            method: "DELETE",
            headers: {
                "Authorization": "Bearer " + getToken()
            }
        }
    )
    if (!response.ok) {
        throw new Error("削除失敗");
    }
}

export async function updateTask(task: Task) {
    const response = await fetch(
        "/tasks/" + task.id,
 {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + getToken()
            },

            body: JSON.stringify(task)
    })
    if (!response.ok) {
        throw new Error("更新失敗");
    }
}

export type NewTask = Omit<Task, "id">;

export async function createTask(task: NewTask) {
    const response = await fetch(
        "/tasks",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + getToken()
            },
            body: JSON.stringify(task)
        }
    );
    if (!response.ok) {
        throw new Error("作成失敗");
    }
}

function getToken(): string {
    const token = localStorage.getItem("token");
    if (!token) {
        throw new Error("no token");
    }
    return token;
}

// Go が返す英語のエラーを、日本語に直す
const REGISTER_ERRORS: Record<string, string> = {
  "username is required": "ユーザー名を入力してください",
  "password is required": "パスワードを入力してください",
  "password is too short": "パスワードは8文字以上にしてください",
  "password is too long": "パスワードが長すぎます(半角72文字まで)",
  "username is already taken": "そのユーザー名は使われています。別の名前にしてください",
};

export async function register(username: string, password: string): Promise<void> {
  const response = await fetch("/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, password }),
  }).catch(() => {
    throw new Error("通信に失敗しました。電波を確認して、もう一度試してください");
  });
  if (!response.ok) {
    const text = (await response.text()).trim();
    throw new Error(REGISTER_ERRORS[text] ?? "登録に失敗しました");
  }
}

export async function login(username: string, password: string):Promise<string> {
    const response = await fetch(
        "/login",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username,
                password
            })
        });
    if (!response.ok) throw new Error("ログイン失敗");    
    const data = await response.json();
    return data.token;
}
  
export type Settings = {
  email: string;
  notify_enabled: boolean;
  notify_time: string;
};

export async function getSettings(): Promise<Settings> {
  const response = await fetch("/me/settings", {
    headers: {
      "Authorization": "Bearer " + getToken(),
    },
  });
  if (!response.ok) {
    throw new Error("設定の取得に失敗しました");
  }
  return await response.json();
}

// Go が返す英語のエラーを、日本語に直す
const SETTINGS_ERRORS: Record<string, string> = {
  "invalid email": "メールアドレスの形式が正しくありません",
  "invalid notify_time (HH:MM)": "時刻の形式が正しくありません",
  "email is required to enable notification":
    "通知をオンにするには、メールアドレスが必要です",
};

export async function updateSettings(settings: Settings): Promise<void> {
  const response = await fetch("/me/settings", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + getToken(),
    },
    body: JSON.stringify(settings),
  });
  if (!response.ok) {
    const text = (await response.text()).trim();
    throw new Error(SETTINGS_ERRORS[text] ?? "設定の保存に失敗しました");
  }
}

// プッシュ通知の登録に使う公開鍵を、サーバーからもらう
export async function getPushPublicKey(): Promise<string> {
  const response = await fetch("/push/public-key");
  if (!response.ok) {
    throw new Error("公開鍵の取得に失敗しました");
  }
  const data = await response.json();
  return data.public_key;
}

// この端末の宛先を、サーバーに保存してもらう
export async function savePushSubscription(
  subscription: PushSubscription
): Promise<void> {
  const response = await fetch("/me/push-subscriptions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + getToken(),
    },
    body: JSON.stringify(subscription),
  });
  if (!response.ok) {
    throw new Error("通知の登録に失敗しました");
  }
}

// この端末の宛先を、サーバーから消してもらう
export async function deletePushSubscription(endpoint: string): Promise<void> {
  const response = await fetch("/me/push-subscriptions", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + getToken(),
    },
    body: JSON.stringify({ endpoint }),
    signal: AbortSignal.timeout(5000), // 電波が悪くても、ログアウトを長く待たせない
  });
  if (!response.ok) {
    throw new Error("通知の解除に失敗しました");
  }
}
