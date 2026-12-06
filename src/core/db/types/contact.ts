// src/db/types/contact.ts

export type ContactType = 'PERSON' | 'BANK' | 'MERCHANT';

export interface Contact {
  id?: number;
  name: string;
  contactType: ContactType;
  notes?: string;
}