import { useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useSubscriptions } from '@/hooks/useSubscriptions';
import { serviceTitle } from '../../supabase/functions/_shared/subscriptionReminderRules';

/**
 * Client-side subscription reminder checker.
 * Runs on app load and creates in-app notifications + browser notifications
 * for subscriptions approaching their due date.
 */
export function useSubscriptionReminders() {
  const { user, isOnline } = useOfflineAuth();
  const { subscriptions } = useSubscriptions();

  const checkAndNotify = useCallback(async () => {
    if (!user?.id || !isOnline || user.isOffline) return;
    if (subscriptions.length === 0) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const reminders: { title: string; message: string; type: string; subscriptionId: string }[] = [];

    for (const sub of subscriptions) {
      const title = serviceTitle(sub.serviceName, sub.serviceInstance);
      if (!sub.isActive) continue;

      const dueDate = new Date(sub.nextDueDate);
      dueDate.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays < 0) {
        reminders.push({
          title: `⚠️ Abonnement en retard`,
          message: `L'abonnement "${title}" de ${sub.clientName} est en retard de ${Math.abs(diffDays)} jour(s). Montant: ${sub.amount} ${sub.currency}`,
          type: 'overdue',
          subscriptionId: sub.id,
        });
      } else if (diffDays === 0) {
        reminders.push({
          title: `📅 Échéance aujourd'hui`,
          message: `L'abonnement "${title}" de ${sub.clientName} arrive à échéance aujourd'hui. Montant: ${sub.amount} ${sub.currency}`,
          type: 'reminder',
          subscriptionId: sub.id,
        });
      } else if (diffDays <= 3) {
        reminders.push({
          title: `🔔 Échéance dans ${diffDays} jour(s)`,
          message: `L'abonnement "${title}" de ${sub.clientName} expire le ${dueDate.toLocaleDateString('fr-FR')}. Montant: ${sub.amount} ${sub.currency}`,
          type: 'reminder',
          subscriptionId: sub.id,
        });
      } else if (diffDays <= 7 && diffDays > 3) {
        reminders.push({
          title: `📋 Rappel d'abonnement`,
          message: `L'abonnement "${title}" de ${sub.clientName} expire dans ${diffDays} jours (${dueDate.toLocaleDateString('fr-FR')}). Montant: ${sub.amount} ${sub.currency}`,
          type: 'reminder',
          subscriptionId: sub.id,
        });
      }
    }

    if (reminders.length === 0) return;

    // Check which notifications already exist today to avoid duplicates
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const { data: existingToday } = await (supabase.from as any)('notifications')
      .select('subscription_id, type')
      .eq('user_id', user.id)
      .gte('created_at', todayStart.toISOString());

    const existingSet = new Set(
      (existingToday || []).map((n: any) => `${n.subscription_id}-${n.type}`)
    );

    const newReminders = reminders.filter(
      r => !existingSet.has(`${r.subscriptionId}-${r.type}`)
    );

    if (newReminders.length === 0) return;

    // Insert new notifications
    const inserts = newReminders.map(r => ({
      user_id: user.id,
      title: r.title,
      message: r.message,
      type: r.type,
      subscription_id: r.subscriptionId,
    }));

    await (supabase.from as any)('notifications').insert(inserts);

    // Show browser notifications
    if ('Notification' in window && Notification.permission === 'granted') {
      for (const r of newReminders.slice(0, 3)) {
        new Notification(r.title, {
          body: r.message,
          icon: '/pwa-icon-512.png',
        });
      }
    }
  }, [user?.id, isOnline, subscriptions]);

  // Check on mount and when subscriptions change
  useEffect(() => {
    const timer = setTimeout(checkAndNotify, 3000); // Delay to let data load
    return () => clearTimeout(timer);
  }, [checkAndNotify]);

  // Also check periodically (every 4 hours)
  useEffect(() => {
    const interval = setInterval(checkAndNotify, 4 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [checkAndNotify]);
}
