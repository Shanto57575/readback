import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AuthCardProps = { title: string; description: string; children: ReactNode; footer: ReactNode };

// Centered card used by the login and register pages.
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <div className="w-full max-w-sm space-y-4">
        <p className="text-center text-lg font-semibold tracking-tight">Readback</p>
        <Card>
          <CardHeader>
            {/* CardTitle is a <div>; the <h1> gives the page a real heading for screen readers. */}
            <CardTitle>
              <h1>{title}</h1>
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
        <p className="text-center text-sm text-muted-foreground">{footer}</p>
      </div>
    </main>
  );
}
