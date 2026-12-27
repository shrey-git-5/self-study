import { Navigate, Route, Routes } from "react-router";

import type { PendingStep } from "./api/auth";
import { useSession } from "./auth/session";
import { AppLayout } from "./components/AppLayout";
import { NewPath, Onboarding } from "./questions/Questions";
import { Account } from "./pages/Account";
import { ConfirmAge } from "./pages/ConfirmAge";
import { EnterCode } from "./pages/EnterCode";
import { Explore } from "./pages/Explore";
import { ForgotPassword } from "./pages/ForgotPassword";
import { GoalStatus } from "./pages/GoalStatus";
import { GoogleCallback } from "./pages/GoogleCallback";
import { Learning } from "./pages/Learning";
import { LearningPath } from "./pages/LearningPath";
import { Lesson } from "./pages/Lesson";
import { Notes } from "./pages/Notes";
import { ResetPassword } from "./pages/ResetPassword";
import { SignIn } from "./pages/SignIn";
import { SignUp } from "./pages/SignUp";
import { TakeTest } from "./pages/TakeTest";
import { Tests } from "./pages/Tests";

const CODE_STEPS: Partial<Record<PendingStep, string>> = {
  login_by_code: "/sign-in/code",
  verify_email: "/verify-email",
};

/**
 * Which pages exist depends on how far sign-in has got. This is navigation only: the
 * server refuses every protected request until all steps are complete.
 */
export function App() {
  const { user, pending } = useSession();
  const reset = <Route path="/reset-password" element={<ResetPassword />} />;

  if (user && !user.is_adult) {
    return (
      <Routes>
        {reset}
        <Route path="*" element={<ConfirmAge />} />
      </Routes>
    );
  }

  if (user) {
    return (
      <Routes>
        {reset}
        <Route path="/welcome" element={<Onboarding />} />
        <Route path="/goals/new" element={<NewPath />} />
        <Route element={<AppLayout />}>
          <Route path="/learning" element={<Learning />} />
          <Route path="/goals/:id" element={<GoalStatus />} />
          <Route path="/paths/:id" element={<LearningPath />} />
          <Route path="/lessons/:id" element={<Lesson />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/tests" element={<Tests />} />
          <Route path="/tests/:id" element={<TakeTest />} />
          <Route path="/account" element={<Account user={user} />} />
        </Route>
        <Route path="*" element={<Navigate to="/learning" replace />} />
      </Routes>
    );
  }

  const codePath = pending && CODE_STEPS[pending];
  if (codePath) {
    return (
      <Routes>
        {reset}
        <Route
          path={codePath}
          element={<EnterCode step={pending === "verify_email" ? "verify_email" : "login_by_code"} />}
        />
        <Route path="*" element={<Navigate to={codePath} replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      {reset}
      <Route path="/sign-in" element={<SignIn />} />
      <Route path="/sign-up" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/auth/callback" element={<GoogleCallback />} />
      <Route path="*" element={<Navigate to="/sign-in" replace />} />
    </Routes>
  );
}
