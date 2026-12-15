-- B11 Learning Data & Progress Persistence
-- Additive, user-owned progress. No existing records are modified.
CREATE TABLE IF NOT EXISTS learning_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  experience_id varchar(120) NOT NULL,
  current_step integer NOT NULL DEFAULT 0 CHECK (current_step >= 0),
  status varchar(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learning_progress_user_experience_uq UNIQUE (user_id, experience_id)
);
CREATE INDEX IF NOT EXISTS learning_progress_user_updated_idx ON learning_progress (user_id, updated_at);
CREATE INDEX IF NOT EXISTS learning_progress_experience_idx ON learning_progress (experience_id);
