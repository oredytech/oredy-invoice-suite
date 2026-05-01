export interface Contract {
  id: string;
  userId: string;
  title: string;
  content: string;
  status: 'draft' | 'pending' | 'active' | 'completed' | 'cancelled';
  currency: string;
  totalAmount: number;
  startDate?: string;
  endDate?: string;
  notes?: string;
  templateId?: string;
  clientId?: string;
  subscriptionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContractSignatory {
  id: string;
  contractId: string;
  name: string;
  email: string;
  role: string;
  signedAt?: string;
  signatureData?: string;
  signingToken: string;
  status: 'pending' | 'signed' | 'declined';
  createdAt: string;
}
