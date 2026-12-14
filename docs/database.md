# Database and authorization

```mermaid
erDiagram
  AUTH_USER ||--|| PROFILE : owns
  WORKSPACE ||--o{ WORKSPACE_MEMBER : contains
  PROFILE ||--o{ WORKSPACE_MEMBER : joins
  WORKSPACE ||--o{ INVITATION : authorizes
  WORKSPACE ||--o{ TEAM : contains
  TEAM ||--o{ TEAM_MEMBER : includes
  PROFILE ||--o{ TEAM_MEMBER : serves
  TEAM ||--o{ PROJECT : owns
  PROJECT ||--o{ ISSUE : numbers
  ISSUE ||--o{ ISSUE : parents
  ISSUE ||--o{ ISSUE_COMMENT : receives
  PROJECT ||--o{ SPRINT : schedules
  WORKSPACE ||--o{ ASSIGNMENT : publishes
  ASSIGNMENT ||--o{ ASSIGNMENT_TARGET : reaches
  ASSIGNMENT_TARGET ||--o{ ASSIGNMENT_SUBMISSION : versions
  ASSIGNMENT_SUBMISSION ||--o{ ASSIGNMENT_EVALUATION : records
  GITHUB_INSTALLATION ||--o{ GITHUB_REPOSITORY : grants
  PROJECT ||--o{ GITHUB_REPOSITORY : links
  GITHUB_REPOSITORY ||--o{ GITHUB_ACTIVITY : receives
```

Workspace access lives in `workspace_members`. Role changes require an operator connection. The team membership constraint permits one primary team per workspace, and only active students can create teams or hold team membership. Team decisions lock the team record before admitting members, and the membership uniqueness constraint protects concurrent decisions across teams. Team project visibility extends to active members of the owning team, explicit project members, and the workspace mentors. Personal projects stay private to their owner and any explicit project members.

Issues share a relational table with a typed parent foreign key. The foreign key checks parent identity, project identity, and the expected parent type. An Epic has a null parent, and every other type requires a parent exactly one level above it. Project-local issue numbers come from a serialized counter and retain the same key for the life of the issue. Progress rolls up from descendant tasks and subtasks.

Assignment targets reference exactly one student or team. Team targets follow the current active roster. Version creation locks the target row and writes an immutable submission and file record. Evaluations append rows. A revision unlocks the next version, and an evaluation can score only the latest version. Private Storage reads require access to the owning issue, assignment, or submission.

Every application table enables RLS. User mutations run with the signed-in user’s session, and privileged SQL functions verify workspace ownership or role before writing. The service role handles verified GitHub identity, repository metadata, webhook ingestion, and scheduled deadline notifications. GitHub event kinds share a relational activity table keyed by repository, event kind, and external ID. Each webhook delivery inserts its delivery ID and applies the activity changes in one transaction.
