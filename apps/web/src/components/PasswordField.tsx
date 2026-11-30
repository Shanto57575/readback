import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { FormField } from "@/components/FormField";

type PasswordFieldProps = Omit<ComponentProps<typeof FormField>, "type" | "trailing">;

// A password input with an eye button that shows or hides what was typed.
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  const toggle = (
    <button
      type="button" // not "submit": clicking the eye must not send the form
      onClick={() => setVisible(!visible)}
      aria-label={visible ? "Hide password" : "Show password"}
      className="rounded p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );

  return <FormField {...props} type={visible ? "text" : "password"} trailing={toggle} />;
}
