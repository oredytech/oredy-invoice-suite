import { supabase } from '@/integrations/supabase/client';

export type ActivityAction = 'created' | 'updated' | 'deleted' | 'paid' | 'shared' | 'restored';
export type ActivityEntity = 'invoice' | 'expense' | 'debt' | 'template' | 'client' | 'stock' | 'team' | 'payment';

export async function logActivity(params: {
  userId?: string | null;
  action: ActivityAction;
  entityType: ActivityEntity;
  entityId?: string | null;
  entityLabel?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    if (!params.userId) return;
    await (supabase.from('activity_log' as any) as any).insert({
      user_id: params.userId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      entity_label: params.entityLabel ?? null,
      metadata: params.metadata ?? {},
    });
  } catch (e) {
    // Silent — audit log must never break UX
    console.debug('activity log failed', e);
  }
}