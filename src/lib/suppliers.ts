/** Rules for supplier deposits (consignment) shown to the shop and to the supplier. */

export type DeliveryStatus = 'pending' | 'received' | 'rejected';

export interface DeliveryLike {
  status: DeliveryStatus;
  quantity: number;
  received_quantity: number | null;
  sold?: number | null;
  sale_price?: number | null;
}

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  pending: 'En attente de validation',
  received: 'Reçu en boutique',
  rejected: 'Refusé',
};

/** Received / sold / remaining for one deposit; only validated quantities count. */
export function deliveryProgress(d: DeliveryLike) {
  const received = d.status === 'received' ? Math.max(0, d.received_quantity ?? 0) : 0;
  const sold = Math.min(received, Math.max(0, d.sold ?? 0));
  return {
    received,
    sold,
    remaining: received - sold,
    percent: received ? Math.round((sold / received) * 100) : 0,
    salesAmount: d.sale_price != null ? Math.round(sold * Number(d.sale_price) * 100) / 100 : null,
  };
}

export interface DeliveryDraft { productName: string; quantity: number; unitCost: number; suggestedPrice: number | '' }

/** Returns a French error message, or null when the supplier's deposit can be sent. */
export function validateDeliveryDraft(d: DeliveryDraft): string | null {
  if (!d.productName.trim()) return 'Entrez le nom du produit';
  if (d.productName.trim().length > 160) return 'Le nom du produit est trop long (160 caractères max.)';
  if (!Number.isInteger(d.quantity) || d.quantity <= 0) return 'La quantité doit être un nombre entier supérieur à 0';
  if (d.quantity > 1_000_000) return 'Quantité trop élevée';
  if (!(d.unitCost >= 0)) return 'Le prix unitaire ne peut pas être négatif';
  if (d.suggestedPrice !== '' && !(Number(d.suggestedPrice) >= 0)) return 'Le prix de vente conseillé ne peut pas être négatif';
  return null;
}

/** The shop may validate between 1 and the quantity announced by the supplier. */
export function validateReceivedQuantity(received: number, announced: number): string | null {
  if (!Number.isInteger(received) || received < 1 || received > announced) return `La quantité reçue doit être entre 1 et ${announced}`;
  return null;
}
