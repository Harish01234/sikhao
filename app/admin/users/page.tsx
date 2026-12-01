import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthSession } from "@/lib/auth-redirect";

import { listUsers } from "./actions";
import { AdminLoadError, UsersTable } from "./users-table";

export const instant = false;

export default async function AdminUsersPage() {
  const session = await getAuthSession();
  const result = await listUsers();

  return (
    <div className="bg-background px-4 py-6 text-foreground">
      <Card>
        <CardHeader>
          <CardTitle>People</CardTitle>
          <CardDescription>
            Search, filter by role or ban status, change a role, or ban someone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {"error" in result ? (
            <AdminLoadError message={result.error ?? "Could not load people."} />
          ) : (
            <UsersTable
              initialUsers={result.users}
              initialTotal={result.total}
              currentUserId={session?.user.id ?? ""}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
