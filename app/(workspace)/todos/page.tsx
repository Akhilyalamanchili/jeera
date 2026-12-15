import Link from "next/link";
import { rows, workspace } from "@/lib/supabase";
import type { Todo } from "@/lib/types";
import { Empty, PageHead, Panel } from "@/components/presentation";
import { TodoList } from "@/components/todo-list";
import { Button } from "@/components/ui/button";

export default async function Page() {
  const ctx = await workspace();
  if (!ctx)
    return (
      <>
        <PageHead title="To-do" />
        <Panel>
          <Empty
            title="Supabase setup required"
            detail="Add your Supabase environment variables to access your to-do list."
            action={
              <Button asChild>
                <Link href="/login">Go to sign in</Link>
              </Button>
            }
          />
        </Panel>
      </>
    );
  const todos = await rows<Todo>(
    ctx.client
      .from("personal_todos")
      .select("*")
      .eq("workspace_id", ctx.id)
      .eq("user_id", ctx.user.id)
      .order("completed")
      .order("created_at", { ascending: false }),
  );
  return (
    <>
      <PageHead
        title="To-do"
        description="Click a box to complete, double-click text to edit."
      />
      <Panel>
        <TodoList todos={todos} />
      </Panel>
    </>
  );
}
