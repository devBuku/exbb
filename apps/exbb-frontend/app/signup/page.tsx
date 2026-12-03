import { Suspense } from "react";
import { AuthPage } from "@/components/AuthPage";

export default function Signup() {
  return (
    <Suspense>
      <AuthPage isSignin={false} />
    </Suspense>
  );
}
