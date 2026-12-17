-- Arsip khotbah (docs/spec.md §4.13): tautan video + ringkasan singkat dari tim media. Video tidak di-hosting sendiri.
CREATE TABLE sermons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  preached_on date NOT NULL,
  preacher text NOT NULL DEFAULT '' CHECK (length(preacher) <= 80),
  verse_ref text NOT NULL DEFAULT '' CHECK (length(verse_ref) <= 60),
  video_url text NOT NULL DEFAULT '' CHECK (length(video_url) <= 300 AND (video_url = '' OR video_url ~ '^https://')),
  summary text NOT NULL DEFAULT '' CHECK (length(summary) <= 800),
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sermons_public_idx ON sermons (branch_id, preached_on DESC) WHERE status = 'terbit';
