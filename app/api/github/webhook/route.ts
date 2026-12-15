import { service } from "@/lib/supabase";
import { parseEvents, verifySignature } from "@/lib/github-events";
export async function POST(req: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret)
    return new Response("Webhook is not configured", { status: 503 });
  const raw = Buffer.from(await req.arrayBuffer());
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"), secret))
    return new Response("Invalid signature", { status: 401 });
  const event = req.headers.get("x-github-event");
  const delivery = req.headers.get("x-github-delivery");
  if (!event || !delivery)
    return new Response("Missing delivery metadata", { status: 400 });
  if (
    ![
      "push",
      "pull_request",
      "pull_request_review",
      "issues",
      "issue_comment",
      "status",
      "merge_group",
      "installation",
      "installation_repositories",
      "github_app_authorization",
      "ping",
    ].includes(event)
  )
    return new Response(null, { status: 204 });
  let data;
  try {
    data = parseEvents(event, JSON.parse(raw.toString()));
  } catch {
    return new Response("Invalid webhook payload", { status: 400 });
  }
  const { error } = await service().rpc("ingest_github", {
    delivery_id: delivery,
    event_name: event,
    ...data,
  });
  return new Response(error ? "Delivery could not be recorded" : null, {
    status: error ? 500 : 204,
  });
}
