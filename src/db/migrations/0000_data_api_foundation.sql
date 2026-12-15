-- B5 Data & API Foundation
-- Additive baseline only. No existing tables or rows are altered or dropped.

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identity_issuer varchar(500) NOT NULL,
  identity_subject varchar(500) NOT NULL,
  email varchar(320),
  display_name varchar(160),
  status varchar(24) NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_identity_issuer_subject_uq UNIQUE (identity_issuer, identity_subject)
);

CREATE INDEX IF NOT EXISTS users_status_idx ON users (status);

CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug varchar(100) NOT NULL UNIQUE,
  name varchar(180) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS organizations_status_idx ON organizations (status);

CREATE TABLE IF NOT EXISTS organization_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  role varchar(64) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organization_memberships_org_user_uq UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS organization_memberships_user_idx ON organization_memberships (user_id);
CREATE INDEX IF NOT EXISTS organization_memberships_org_status_idx ON organization_memberships (organization_id, status);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_subject varchar(500),
  action varchar(160) NOT NULL,
  resource_type varchar(120) NOT NULL,
  resource_id varchar(180),
  owner_type varchar(24) NOT NULL CHECK (owner_type IN ('user', 'organization', 'platform')),
  owner_id varchar(180) NOT NULL,
  module_id varchar(120) NOT NULL,
  request_id varchar(120) NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS audit_events_occurred_at_idx ON audit_events (occurred_at);
CREATE INDEX IF NOT EXISTS audit_events_owner_idx ON audit_events (owner_type, owner_id, occurred_at);
CREATE INDEX IF NOT EXISTS audit_events_request_id_idx ON audit_events (request_id);
