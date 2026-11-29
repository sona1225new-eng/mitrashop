import LoginPage from "../../src/LoginPage.jsx";

export const metadata = {
  title: "Create Account — Mitra Shop",
  description: "Create a Mitra Shop customer account.",
};

export default function SignupRoute() {
  return <LoginPage initialMode="signup" />;
}
