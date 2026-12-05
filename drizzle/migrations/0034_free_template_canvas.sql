ALTER TABLE public.document_templates
  ADD COLUMN IF NOT EXISTS layout_mode TEXT NOT NULL DEFAULT 'automatic',
  ADD COLUMN IF NOT EXISTS canvas_elements JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS canvas_background TEXT NOT NULL DEFAULT '#ffffff';

ALTER TABLE public.document_templates
  DROP CONSTRAINT IF EXISTS document_templates_layout_mode_check;

ALTER TABLE public.document_templates
  ADD CONSTRAINT document_templates_layout_mode_check
  CHECK (layout_mode IN ('automatic', 'free'));

COMMENT ON COLUMN public.document_templates.layout_mode IS 'Document layout engine: automatic preserves legacy rendering; free uses positioned canvas elements.';
COMMENT ON COLUMN public.document_templates.canvas_elements IS 'User-authored visual elements with percentage-based geometry and dynamic invoice fields.';
COMMENT ON COLUMN public.document_templates.canvas_background IS 'Background color of the free-layout document canvas.';