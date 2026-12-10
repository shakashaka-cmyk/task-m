import { useState } from "react";
import LoginForm from "./components/LoginForm";
import RegisterForm from "./components/RegisterForm";
import MainScreen from "./components/MainScreen";
import Header from "./components/Header";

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

  const handleLogout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  setIsLoggedIn(false);
};

  return (
    <>
      <Header  isLoggedIn={isLoggedIn} onLogout={handleLogout}/>
      {content}
    </>
  );
}

export default App;