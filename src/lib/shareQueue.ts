export type ShareChannel = 'whatsapp' | 'email' | 'telegram' | 'sms';

export interface QueuedShare {
  id: string;
  invoiceId?: string;
  invoiceNumber?: string;
  documentType?: string;
  clientName?: string;
  channel: ShareChannel;
  message: string;
  emailSubject?: string;
  recipient?: string;
  createdAt: number;
}

const KEY = 'facelect_share_queue_v1';

function read(): QueuedShare[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as QueuedShare[]) : [];
  } catch {
    return [];
  }
}

function write(items: QueuedShare[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('share-queue-changed'));
}

export function getShareQueue(): QueuedShare[] {
  return read();
}

export function enqueueShare(item: Omit<QueuedShare, 'id' | 'createdAt'>): QueuedShare {
  const queued: QueuedShare = {
    ...item,
    id: `share_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };
  const items = read();
  items.push(queued);
  write(items);
  return queued;
}

export function removeShare(id: string) {
  write(read().filter((i) => i.id !== id));
}

export function clearShareQueue() {
  write([]);
}

export function buildShareUrl(item: QueuedShare, pdfUrl?: string): string {
  const text = pdfUrl ? `${item.message}\n\n📎 ${pdfUrl}` : item.message;
  switch (item.channel) {
    case 'whatsapp': {
      const base = item.recipient
        ? `https://wa.me/${item.recipient.replace(/[^\d]/g, '')}`
        : 'https://wa.me/';
      return `${base}?text=${encodeURIComponent(text)}`;
    }
    case 'telegram':
      return `https://t.me/share/url?url=${encodeURIComponent(pdfUrl || '')}&text=${encodeURIComponent(item.message)}`;
    case 'sms':
      return `sms:${item.recipient || ''}?body=${encodeURIComponent(text)}`;
    case 'email':
      return `mailto:${item.recipient || ''}?subject=${encodeURIComponent(item.emailSubject || '')}&body=${encodeURIComponent(text)}`;
  }
}