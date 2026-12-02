import { loginSchema } from "@readback/shared";
import { useRef, useState, type SubmitEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useLogin, useMe } from "@/api/auth";
import { AuthCard } from "@/components/AuthCard";
import { DemoLoginHint } from "@/components/DemoLoginHint";
import { FormField } from "@/components/FormField";
import { PasswordField } from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { APP_HOME } from "@/lib/paths";
import { toFieldErrors, type FieldErrors } from "@/lib/form-errors";

export function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  if (me.data) return <Navigate to={APP_HOME} replace />;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    login.mutate(parsed.data, { onSuccess: () => navigate(APP_HOME, { replace: true }) });
  }

  function fillDemo(email: string, password: string) {
    const form = formRef.current;
    if (!form) return;
    (form.elements.namedItem("email") as HTMLInputElement).value = email;
    (form.elements.namedItem("password") as HTMLInputElement).value = password;
  }

  return (
    <AuthCard
      title="Log in"
      description="Review the orders your voice agent took today."
      footer={
        <>
          No account yet? <Link className="font-semibold text-primary underline-offset-4 hover:underline" to="/register">Create one</Link>
        </>
      }
    >
      <DemoLoginHint onUse={fillDemo} />
      <form ref={formRef} className="grid gap-5" onSubmit={handleSubmit} noValidate>
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          error={errors.email}
        />
        <PasswordField
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password}
        />
        {login.error && (
          <p role="alert" className="text-sm text-destructive">
            {login.error.message}
          </p>
        )}
        <Button type="submit" size="lg" className="mt-1" disabled={login.isPending}>
          {login.isPending ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthCard>
  );
}
