import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DocumentTemplate, DocumentType, PaperFormat, FontFamily } from '@/types/invoice';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';

// Admin email for template management
const ADMIN_EMAIL = 'oredymusanda@gmail.com';

export const useAdminTemplates = () => {
  const { user, isOnline } = useOfflineAuth();
  const [adminTemplates, setAdminTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  // Check if current user is admin
  useEffect(() => {
    const checkAdmin = async () => {
      if (user && !user.isOffline) {
        try {
          const { data: { user: authUser } } = await supabase.auth.getUser();
          setIsAdmin(authUser?.email === ADMIN_EMAIL);
        } catch (e) {
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
    };
    checkAdmin();
  }, [user]);

  // Fetch admin templates
  const fetchAdminTemplates = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('document_templates')
        .select('*')
        .eq('is_admin_template', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mappedTemplates: DocumentTemplate[] = (data || []).map((t: any) => ({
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
        isAdminTemplate: t.is_admin_template ?? false,
        layoutMode: (t.layout_mode || 'automatic') as 'automatic' | 'free',
        canvasElements: t.canvas_elements || [],
        canvasBackground: t.canvas_background || '#ffffff',
        createdByAdminEmail: ADMIN_EMAIL,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      }));

      setAdminTemplates(mappedTemplates);
    } catch (error) {
      console.error('Error fetching admin templates:', error);
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    fetchAdminTemplates();
  }, [fetchAdminTemplates]);

  // Create admin template (only for admin)
  const createAdminTemplate = async (
    template: Omit<DocumentTemplate, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'isAdminTemplate' | 'createdByAdminEmail'>
  ): Promise<DocumentTemplate | null> => {
    if (!user || !isAdmin) return null;

    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from('document_templates')
        .insert({
          user_id: user.id,
          name: template.name,
          document_type: template.documentType,
          logo_url: template.logoUrl,
          signature_url: template.signatureUrl,
          primary_color: template.primaryColor,
          secondary_color: template.secondaryColor,
          accent_color: template.accentColor,
          header_bg_color: template.headerBgColor,
          paper_format: template.paperFormat,
          show_curves: template.showCurves,
          show_footer: template.showFooter,
          footer_website: template.footerWebsite,
          footer_phone: template.footerPhone,
          footer_email: template.footerEmail,
          header_title: template.headerTitle,
          custom_number_prefix: template.customNumberPrefix,
          next_invoice_number: template.nextInvoiceNumber,
          signature_size: template.signatureSize,
          logo_size: template.logoSize,
          is_default: template.isDefault,
          layout_mode: template.layoutMode || 'automatic',
          canvas_elements: JSON.parse(JSON.stringify(template.canvasElements || [])),
          canvas_background: template.canvasBackground || '#ffffff',
          is_admin_template: true,
        })
        .select()
        .single();

      if (error) throw error;

      await fetchAdminTemplates();
      return adminTemplates.find((t) => t.id === data.id) || null;
    } catch (error) {
      console.error('Error creating admin template:', error);
      return null;
    }
  };

  // Update admin template (only for admin)
  const updateAdminTemplate = async (
    id: string,
    updates: Partial<Omit<DocumentTemplate, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ) => {
    if (!isAdmin) return;

    try {
      const { error } = await supabase
        .from('document_templates')
        .update({
          name: updates.name,
          document_type: updates.documentType,
          logo_url: updates.logoUrl,
          signature_url: updates.signatureUrl,
          primary_color: updates.primaryColor,
          secondary_color: updates.secondaryColor,
          accent_color: updates.accentColor,
          header_bg_color: updates.headerBgColor,
          paper_format: updates.paperFormat,
          show_curves: updates.showCurves,
          show_footer: updates.showFooter,
          footer_website: updates.footerWebsite,
          footer_phone: updates.footerPhone,
          footer_email: updates.footerEmail,
          header_title: updates.headerTitle,
          custom_number_prefix: updates.customNumberPrefix,
          next_invoice_number: updates.nextInvoiceNumber,
          signature_size: updates.signatureSize,
          logo_size: updates.logoSize,
          is_default: updates.isDefault,
          layout_mode: updates.layoutMode || 'automatic',
          canvas_elements: JSON.parse(JSON.stringify(updates.canvasElements || [])),
          canvas_background: updates.canvasBackground || '#ffffff',
        })
        .eq('id', id);

      if (error) throw error;

      await fetchAdminTemplates();
    } catch (error) {
      console.error('Error updating admin template:', error);
    }
  };

  // Delete admin template (only for admin)
  const deleteAdminTemplate = async (id: string) => {
    if (!isAdmin) return;

    try {
      const { error } = await supabase
        .from('document_templates')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setAdminTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch (error) {
      console.error('Error deleting admin template:', error);
    }
  };

  return {
    adminTemplates,
    loading,
    isAdmin,
    createAdminTemplate,
    updateAdminTemplate,
    deleteAdminTemplate,
    refetch: fetchAdminTemplates,
  };
};
