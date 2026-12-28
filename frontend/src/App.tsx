import { useState } from "react";
import LoginForm from "./components/LoginForm";
import RegisterForm from "./components/RegisterForm";
import MainScreen from "./components/MainScreen";
import Header from "./components/Header";
import { clearBadge } from "./badge";
import { disablePush } from "./push";

type AuthView = "login" | "register";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    () => localStorage.getItem("token") !== null
  );
  const [authView, setAuthView] = useState<AuthView>("login");

  let content;
  if (isLoggedIn) {
    content = <MainScreen />;
  } else if (authView === "register") {
    content = <RegisterForm onBack={() => setAuthView("login")} />;
  } else {
    content = (
      <LoginForm
        onRegisterClick={() => setAuthView("register")}
        onLoginSuccess={() => setIsLoggedIn(true)}
      />
    );
  }

  const handleLogout = async () => {
  // ログアウトした端末に、通知が届き続けないようにする
  // Go に本人だと伝えるトークンが要るので、消す前にやる
  try {
    await disablePush();
  } catch (error) {
    console.error(error); // 失敗しても、ログアウトはできるようにする
  }

  localStorage.removeItem("token");
  localStorage.removeItem("username");
  setIsLoggedIn(false);
  void clearBadge(); // 前の人の数字を残さない
};

  return (
    <>
      <Header  isLoggedIn={isLoggedIn} onLogout={handleLogout}/>
      {content}
    </>
  );
}

export default App;