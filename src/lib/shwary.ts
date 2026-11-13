import { supabase } from '@/integrations/supabase/client';

export interface CreatePaymentRequestInput {
  userId: string;
  amount: number;
  currency?: string;
  countryCode?: string;
  invoiceId?: string;
  debtId?: string;
  reference?: string;
  description?: string;
  recipientName?: string;
}

export interface PaymentRequestRow {
  id: string;
  public_token: string;
  amount: number;
  currency: string;
  country_code: string;
  status: string;
  reference: string | null;
  description: string | null;
  recipient_name: string | null;
  shwary_tx_id: string | null;
  failure_reason: string | null;
  user_id: string;
  invoice_id: string | null;
  debt_id: string | null;
}

function publicBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}`;
}

export function buildPaymentUrl(token: string): string {
  return `${publicBaseUrl()}/pay/${token}`;
}

export async function createPaymentRequest(input: CreatePaymentRequestInput): Promise<PaymentRequestRow | null> {
  try {
    const { data, error } = await supabase
      .from('payment_requests' as any)
      .insert({
        user_id: input.userId,
        amount: input.amount,
        currency: input.currency || 'CDF',
        country_code: input.countryCode || 'DRC',
        invoice_id: input.invoiceId || null,
        debt_id: input.debtId || null,
        reference: input.reference || null,
        description: input.description || null,
        recipient_name: input.recipientName || null,
      })
      .select('*')
      .single();
    if (error) {
      console.error('createPaymentRequest error', error);
      return null;
    }
    return data as unknown as PaymentRequestRow;
  } catch (e) {
    console.error(e);
    return null;
  }
}

/** Public view of a payment link, read by its secret token only (no other fields are exposed). */
export interface PublicPaymentRequest {
  public_token: string;
  amount: number;
  currency: string;
  status: string;
  reference: string | null;
  description: string | null;
  recipient_name: string | null;
  failure_reason: string | null;
  charged_amount: number | null;
  charged_currency: string | null;
  in_progress: boolean;
  completed_at: string | null;
}

export async function getPaymentRequestByToken(token: string): Promise<PublicPaymentRequest | null> {
  const { data, error } = await (supabase.rpc as any)('get_payment_request_public', { p_token: token });
  if (error) {
    console.error(error);
    return null;
  }
  return (data as PublicPaymentRequest) || null;
}

export interface PublicMerchantInfo {
  company_name: string | null;
  rccm: string | null;
  id_nat: string | null;
  tax_number: string | null;
  logo_url: string | null;
}

export async function getPublicMerchantInfo(token: string): Promise<PublicMerchantInfo | null> {
  const { data, error } = await (supabase.rpc as any)('get_public_merchant_info', { p_token: token });
  if (error) {
    console.error('getPublicMerchantInfo error', error);
    return null;
  }
  const row = Array.isArray(data) ? data[0] : data;
  return (row as PublicMerchantInfo) || null;
}

export async function initiateShwaryPayment(paymentToken: string, clientPhoneNumber: string) {
  const { data, error } = await supabase.functions.invoke('pawapay-initiate', {
    body: { paymentToken, clientPhoneNumber },
  });
  if (error) throw error;
  if (data && data.ok === false) {
    throw new Error(data.error || 'Erreur de paiement');
  }
  return data;
}