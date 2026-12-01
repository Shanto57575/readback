import { loginSchema } from "@readback/shared";
import { useState, type SubmitEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useLogin, useMe } from "@/api/auth";
import { AuthCard } from "@/components/AuthCard";
import { FormField } from "@/components/FormField";
import { PasswordField } from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { toFieldErrors, type FieldErrors } from "@/lib/form-errors";

export function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<FieldErrors>({});

  if (me.data) return <Navigate to="/" replace />;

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
    login.mutate(parsed.data, { onSuccess: () => navigate("/", { replace: true }) });
  }

  return (
    <AuthCard
      title="Log in"
      description="Review the orders your voice agent took."
      footer={
        <>
          No account yet? <Link className="underline" to="/register">Create one</Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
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
        <Button type="submit" disabled={login.isPending}>
          {login.isPending ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthCard>
  );
}
