import { useMe } from "@/api/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Placeholder until phase 3 adds calls, findings and stats.
export function DashboardPage() {
  const { data: me } = useMe();
  if (!me) return null; // ProtectedRoute only renders this page with a session.

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{me.restaurant.name}</h1>
        <p className="text-sm text-muted-foreground">
          Currency {me.restaurant.currency} · Time zone {me.restaurant.timezone}
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>No calls yet</CardTitle>
          <CardDescription>
            Calls, findings and the menu editor arrive in the next phases. You're set up and
            logged in.
          </CardDescription>
        </CardHeader>
        <CardContent />
      </Card>
    </div>
  );
}
