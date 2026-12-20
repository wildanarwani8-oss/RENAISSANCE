-- CP02: allow the server-only runtime role to persist learner progress.
-- Ownership is enforced by transaction-local app.user_id and RLS; no public Data API access is granted.
GRANT SELECT, INSERT, UPDATE ON TABLE public.learning_progress TO renaissance_runtime;

DROP POLICY IF EXISTS renaissance_runtime_learning_progress_select ON public.learning_progress;
CREATE POLICY renaissance_runtime_learning_progress_select
  ON public.learning_progress
  FOR SELECT TO renaissance_runtime
  USING (user_id = NULLIF(current_setting('app.user_id', true), '')::uuid);

DROP POLICY IF EXISTS renaissance_runtime_learning_progress_insert ON public.learning_progress;
CREATE POLICY renaissance_runtime_learning_progress_insert
  ON public.learning_progress
  FOR INSERT TO renaissance_runtime
  WITH CHECK (user_id = NULLIF(current_setting('app.user_id', true), '')::uuid);

DROP POLICY IF EXISTS renaissance_runtime_learning_progress_update ON public.learning_progress;
CREATE POLICY renaissance_runtime_learning_progress_update
  ON public.learning_progress
  FOR UPDATE TO renaissance_runtime
  USING (user_id = NULLIF(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.user_id', true), '')::uuid);
