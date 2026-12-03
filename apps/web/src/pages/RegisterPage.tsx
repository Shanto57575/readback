import { registerSchema } from "@readback/shared";
import { useState, type SubmitEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useMe, useRegister } from "@/api/auth";
import { AuthCard } from "@/components/AuthCard";
import { FormField } from "@/components/FormField";
import { PasswordField } from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { APP_HOME } from "@/lib/paths";
import { toFieldErrors, type FieldErrors } from "@/lib/form-errors";

// Creates a restaurant and its owner account. Currency and time zone use the defaults
// (BDT, Asia/Dhaka) for now; a settings page can change them later.
export function RegisterPage() {
  const me = useMe();
  const register = useRegister();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<FieldErrors>({});

  if (me.data) return <Navigate to={APP_HOME} replace />;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse({
      restaurantName: form.get("restaurantName"),
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    register.mutate(parsed.data, { onSuccess: () => navigate(APP_HOME, { replace: true }) });
  }

  return (
    <AuthCard
      title="Create your restaurant"
      description="Set up your restaurant, then connect your voice agent or try a demo call."
      footer={
        <>
          Already have an account? <Link className="font-semibold text-primary underline-offset-4 hover:underline" to="/login">Log in</Link>
        </>
      }
    >
      <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
        <FormField
          name="restaurantName"
          label="Restaurant name"
          placeholder="e.g. Harbor Street Grill"
          error={errors.restaurantName}
        />
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@restaurant.com"
          error={errors.email}
        />
        <PasswordField
          name="password"
          label="Password (at least 8 characters)"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          error={errors.password}
        />
        {register.error && (
          <p role="alert" className="text-sm text-destructive">
            {register.error.message}
          </p>
        )}
        <Button type="submit" size="lg" className="mt-1" disabled={register.isPending}>
          {register.isPending ? "Creating…" : "Create account"}
        </Button>
      </form>
    </AuthCard>
  );
}
