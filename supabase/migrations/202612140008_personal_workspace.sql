-- The default context is the personal workspace; teams appear in the switcher.
update public.workspaces set name = 'Personal Workspace' where name = 'Workspace';
