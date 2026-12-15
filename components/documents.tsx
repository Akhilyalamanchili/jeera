import { Download, FileText, FolderOpen } from "lucide-react";
import { rows, type Context } from "@/lib/supabase";
import { displayDate } from "@/lib/domain";
import type { Profile, WorkspaceDocument } from "@/lib/types";
import { ActionForm, Dialog, Field, Files, TextArea } from "./forms";
import { Badge, Empty, PageHead, Panel } from "./presentation";
import { Button } from "./ui/button";

function formatSize(bytes: number | null) {
  if (bytes === null) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export async function Documents({ ctx }: { ctx: Context }) {
  const [documents, profiles] = await Promise.all([
    rows<WorkspaceDocument>(
      ctx.client
        .from("workspace_documents")
        .select("*")
        .eq("workspace_id", ctx.id)
        .order("created_at", { ascending: false }),
    ),
    rows<Profile>(ctx.client.from("profiles").select("*").order("full_name")),
  ]);
  const signed = await Promise.all(
    documents.map(async (document) => ({
      document,
      result: await ctx.client.storage
        .from("jeera-files")
        .createSignedUrl(document.path, 3600, {
          download: document.filename,
        }),
    })),
  );
  const uploadAssignment = (
    <Dialog title="Upload assignment" trigger="Upload assignment">
      <p className="muted">
        Attach your assignment file. Everyone in the workspace can download it.
      </p>
      <ActionForm
        operation="document.upload"
        hidden={{ kind: "assignment" }}
        label="Upload assignment"
      >
        <Field
          label="Title (optional)"
          name="title"
          placeholder="e.g. Week 3 assignment"
        />
        <TextArea label="Notes" name="notes" placeholder="Add a note…" />
        <Files label="Assignment files" />
      </ActionForm>
    </Dialog>
  );
  const uploadDoc = (
    <Dialog title="Upload document" trigger="Upload document">
      <p className="muted">
        Upload any document for the class workspace — notes, references, or
        guides.
      </p>
      <ActionForm
        operation="document.upload"
        hidden={{ kind: "document" }}
        label="Upload document"
      >
        <Field
          label="Title (optional)"
          name="title"
          placeholder="Document title"
        />
        <TextArea label="Notes" name="notes" placeholder="Add a note…" />
        <Files label="Document files" />
      </ActionForm>
    </Dialog>
  );
  return (
    <>
      <PageHead
        title="Documents"
        description="Upload assignment files and mentor documents with Supabase Storage."
        actions={
          <>
            {uploadAssignment}
            {ctx.mentor && uploadDoc}
          </>
        }
      />
      <Panel
        title="Workspace files"
        description={
          documents.length
            ? documents.length +
              " uploaded file" +
              (documents.length === 1 ? "" : "s")
            : "Files shared with the class workspace"
        }
      >
        {documents.length ? (
          signed.map(({ document, result }) => {
            const uploader = profiles.find(
              (profile) => profile.id === document.uploaded_by,
            );
            const canDelete =
              ctx.mentor || document.uploaded_by === ctx.user.id;
            return (
              <div className="list-line document-row" key={document.id}>
                <div className="document-main">
                  <span className="document-icon">
                    <FileText size={18} />
                  </span>
                  <div className="document-copy">
                    {result.data?.signedUrl ? (
                      <a
                        href={result.data.signedUrl}
                        className="document-title"
                      >
                        {document.title}
                      </a>
                    ) : (
                      <strong className="document-title">
                        {document.title}
                      </strong>
                    )}
                    <small>
                      {document.filename}
                      {document.size_bytes !== null
                        ? " · " + formatSize(document.size_bytes)
                        : ""}
                      {" · "}
                      {uploader?.full_name || uploader?.username || "Member"}
                      {" · "}
                      {displayDate(document.created_at)}
                    </small>
                    {document.notes && (
                      <p className="preserve document-notes">
                        {document.notes}
                      </p>
                    )}
                  </div>
                </div>
                <div className="row-actions">
                  <Badge
                    tone={document.kind === "assignment" ? "blue" : "violet"}
                  >
                    {document.kind === "assignment" ? "Assignment" : "Document"}
                  </Badge>
                  {result.data?.signedUrl && (
                    <Button asChild variant="outline">
                      <a href={result.data.signedUrl}>
                        <Download size={14} />
                        Download
                      </a>
                    </Button>
                  )}
                  {canDelete && (
                    <ActionForm
                      compact
                      operation="document.delete"
                      hidden={{ id: document.id }}
                      label="Delete"
                      variant="outline"
                      confirm="Delete this file?"
                    />
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <Empty
            title="No files yet"
            detail={
              ctx.mentor
                ? "Upload a document or assignment file to get started."
                : "Upload your assignment files here for the class workspace."
            }
            icon={FolderOpen}
          />
        )}
      </Panel>
      <Panel title="How uploads work">
        <div className="padded document-help">
          <p>
            Students can upload assignment files from <strong>Documents</strong>{" "}
            or submit work directly from an assignment in{" "}
            <strong>Assignments</strong>.
          </p>
          <p className="muted">
            Mentors can upload any document and remove files they or others
            shared. Files are stored privately in the <code>jeera-files</code>{" "}
            Supabase Storage bucket and downloaded through signed URLs.
          </p>
        </div>
      </Panel>
    </>
  );
}
