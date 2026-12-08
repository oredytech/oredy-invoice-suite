import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DocumentTemplate, DocumentType, PaperFormat, FontFamily } from '@/types/invoice';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import {
  saveTemplateOffline,
  getTemplatesOffline,
  deleteTemplateOffline,
  addToSyncQueue,
  bulkSaveTemplates,
} from '@/lib/offlineDatabase';

// Default template values matching FACELECT branding
export const DEFAULT_TEMPLATE: Omit<DocumentTemplate, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
  name: 'Modèle par défaut',
  documentType: 'facture',
  logoUrl: '',
  signatureUrl: '',
  primaryColor: '#10B981',
  secondaryColor: '#0EA5E9',
  accentColor: '#059669',
  headerBgColor: '#065F46',
  paperFormat: 'A4',
  showCurves: true,
  showFooter: true,
  footerWebsite: 'www.facelect.com',
  footerPhone: '+243 851 006 476',
  footerEmail: 'contact@facelect.com',
  headerTitle: 'FACELECT',
  customNumberPrefix: '',
  nextInvoiceNumber: 1,
  signatureSize: 120,
  logoSize: 64,
  isDefault: true,
  fontFamily: 'Inter',
  textColor: '#1f2937',
  headerTextColor: '#ffffff',
  tableHeaderTextColor: '#ffffff',
  footerTextColor: '#6b7280',
  marginTop: 20,
  marginBottom: 20,
  marginLeft: 20,
  marginRight: 20,
  headerHeight: 80,
  footerHeight: 60,
  headerLayout: 'left',
  signatureStampOverlap: false,
  signatureStampOffsetX: 0,
  signatureStampOffsetY: 0,
  isAdminTemplate: false,
};

export const useOfflineTemplates = () => {
  const { user, isOnline } = useOfflineAuth();
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<DocumentTemplate[]> => {
    if (!user) return [];

    try {
      const { data, error } = await supabase
        .from('document_templates')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }).abortSignal(networkSignal());

      if (error) throw error;

      const mappedTemplates = (data || []).map((t) => ({
        id: t.id,
        userId: t.user_id,
        name: t.name,
        documentType: t.document_type as DocumentType,
        logoUrl: t.logo_url || '',
        signatureUrl: t.signature_url || '',
        primaryColor: t.primary_color || '#10B981',
        secondaryColor: t.secondary_color || '#0EA5E9',
        accentColor: t.accent_color || '#059669',
        headerBgColor: t.header_bg_color || '#065F46',
        paperFormat: (t.paper_format || 'A4') as PaperFormat,
        showCurves: t.show_curves ?? true,
        showFooter: t.show_footer ?? true,
        footerWebsite: t.footer_website || '',
        footerPhone: t.footer_phone || '',
        footerEmail: t.footer_email || '',
        headerTitle: t.header_title || '',
        customNumberPrefix: t.custom_number_prefix || '',
        nextInvoiceNumber: t.next_invoice_number || 1,
        signatureSize: t.signature_size || 96,
        logoSize: t.logo_size || 64,
        stampUrl: t.stamp_url || '',
        stampSize: t.stamp_size || 80,
        isDefault: t.is_default ?? false,
        fontFamily: 'Inter' as FontFamily,
        textColor: '#1f2937',
        headerTextColor: '#ffffff',
        tableHeaderTextColor: '#ffffff',
        footerTextColor: '#6b7280',
        marginTop: 20,
        marginBottom: 20,
        marginLeft: 20,
        marginRight: 20,
        headerHeight: 80,
        footerHeight: 60,
        headerLayout: ((t as any).header_layout || 'left') as any,
        signatureStampOverlap: (t as any).signature_stamp_overlap ?? false,
        signatureStampOffsetX: (t as any).signature_stamp_offset_x ?? 0,
        signatureStampOffsetY: (t as any).signature_stamp_offset_y ?? 0,
        isAdminTemplate: (t as any).is_admin_template ?? false,
        layoutMode: (t.layout_mode || 'automatic') as 'automatic' | 'free',
        canvasElements: (t.canvas_elements || []) as unknown as DocumentTemplate['canvasElements'],
        canvasBackground: t.canvas_background || '#ffffff',
        createdByAdminEmail: undefined,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      }));

      await bulkSaveTemplates(mappedTemplates);
      return mappedTemplates;
    } catch (error) {
      console.error('Error fetching templates from cloud:', error);
      throw error;
    }
  }, [user?.id, user?.isOffline]);

  const fetchTemplates = useCallback(async () => {
    if (!user?.id) { setTemplates([]); setLoading(false); return; }
    try {
      await loadLocalFirst({
        key: `${user.id}:templates`,
        readLocal: async () => {
          const local = await getTemplatesOffline(user.id);
          return await (local => local)(local);
        },
        publish: setTemplates,
        ready: () => setLoading(false),
        refresh: isOnline && !user.isOffline ? fetchFromCloud : undefined,
      });
    } catch (error) { console.error('Local templates read failed:', error); }
  }, [user?.id, user?.isOffline, isOnline, fetchFromCloud]);

  useEffect(() => {
    void fetchTemplates();
    if (!user) return;
    return watchLocalCache(`${user.id}:templates`, async () => getTemplatesOffline(user.id), setTemplates);
  }, [fetchTemplates]);

  // Realtime: applique instantanément toute modification/insertion/suppression de template
  // à toutes les factures ouvertes (aperçu et PDF lisent le modèle actuel).
  useEffect(() => {
    if (!user || user.isOffline) return;
    const channel = supabase
      .channel(`document_templates:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'document_templates', filter: `user_id=eq.${user.id}` },
        () => {
          fetchTemplates();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, user?.isOffline, fetchTemplates]);

  const createTemplate = async (
    template: Omit<DocumentTemplate, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<DocumentTemplate | null> => {
    if (!user) return null;

    const newTemplate: DocumentTemplate = {
      ...template,
      id: crypto.randomUUID(),
      userId: user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      // Save locally first
      await saveTemplateOffline(newTemplate);
      setTemplates((prev) => [newTemplate, ...prev]);

      // If online, save to cloud
      await addToSyncQueue('template', 'create', newTemplate);

      toast.success('Modèle créé avec succès');
      return newTemplate;
    } catch (error) {
      console.error('Error creating template:', error);
      toast.error('Erreur lors de la création du modèle');
      return null;
    }
  };

  const updateTemplate = async (
    id: string,
    updates: Partial<Omit<DocumentTemplate, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ) => {
    if (!user) return;

    const existing = templates.find((t) => t.id === id);
    if (!existing) return;

    const updatedTemplate: DocumentTemplate = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    try {
      // Save locally first
      await saveTemplateOffline(updatedTemplate);
      setTemplates((prev) => prev.map((t) => (t.id === id ? updatedTemplate : t)));

      // If online, update cloud
      await addToSyncQueue('template', 'update', updatedTemplate);

      toast.success('Modèle mis à jour');
    } catch (error) {
      console.error('Error updating template:', error);
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const deleteTemplate = async (id: string) => {
    try {
      // Delete locally first
      await deleteTemplateOffline(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));

      // If online, delete from cloud
      await addToSyncQueue('template', 'delete', { id, userId: user?.id });

      toast.success('Modèle supprimé');
    } catch (error) {
      console.error('Error deleting template:', error);
      toast.error('Erreur lors de la suppression');
    }
  };

  const getDefaultTemplate = (docType: DocumentType): DocumentTemplate | null => {
    return templates.find((t) => t.documentType === docType && t.isDefault) || null;
  };

  const getNextInvoiceNumber = (template?: DocumentTemplate | null): string => {
    if (template) {
      const prefix = template.customNumberPrefix || '';
      return `${prefix}${String(template.nextInvoiceNumber).padStart(6, '0')}`;
    }
    return String(1).padStart(6, '0');
  };

  const incrementInvoiceNumber = async (templateId: string) => {
    const template = templates.find((t) => t.id === templateId);
    if (template) {
      await updateTemplate(templateId, {
        nextInvoiceNumber: template.nextInvoiceNumber + 1,
      });
    }
  };

  return {
    templates,
    loading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    getDefaultTemplate,
    getNextInvoiceNumber,
    incrementInvoiceNumber,
    refetch: fetchTemplates,
  };
};