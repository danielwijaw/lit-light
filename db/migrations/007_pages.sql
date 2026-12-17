-- Halaman tambahan (docs/spec.md §4.1, D-26): tumpukan blok, draf + snapshot terbit (pola sama dengan `weeks`).
-- branch_id NULL = halaman seluruh gereja (hanya Admin Gereja). Slug unik se-gereja karena rute publik `/<slug>`.
CREATE TABLE pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 40),
  title text NOT NULL,
  template text NOT NULL,
  draft jsonb NOT NULL,
  published jsonb,
  published_title text,
  published_at timestamptz,
  show_in_menu boolean NOT NULL DEFAULT false,
  menu_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((published IS NULL) = (published_at IS NULL))
);
CREATE INDEX pages_menu_idx ON pages (menu_order, title) WHERE published IS NOT NULL AND show_in_menu;
