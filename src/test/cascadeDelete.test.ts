import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Static integrity test: garantit que toute FK vers public.invoices sur les tables
// expenses, debts, payment_requests, pdf_links utilise ON DELETE CASCADE.
// Ainsi supprimer une facture ne laisse jamais de lignes orphelines.
describe('Cascade delete integrity (invoices → dépendances)', () => {
  const migrationsDir = join(process.cwd(), 'supabase', 'migrations');
  const files = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'));
  const allSql = files.map((f) => readFileSync(join(migrationsDir, f), 'utf8')).join('\n');

  const tables = ['expenses', 'debts', 'payment_requests', 'pdf_links'] as const;

  for (const table of tables) {
    it(`${table}.invoice_id référence invoices ON DELETE CASCADE`, () => {
      // Cherche soit une déclaration inline dans un CREATE TABLE, soit un ALTER TABLE ADD CONSTRAINT
      const inlinePattern = new RegExp(
        `invoice_id[^,\\n]*REFERENCES\\s+(?:public\\.)?invoices\\s*\\(id\\)\\s+ON\\s+DELETE\\s+CASCADE`,
        'i',
      );
      const alterPattern = new RegExp(
        `ALTER\\s+TABLE\\s+(?:public\\.)?${table}[\\s\\S]*?FOREIGN\\s+KEY\\s*\\(\\s*invoice_id\\s*\\)[\\s\\S]*?REFERENCES\\s+(?:public\\.)?invoices\\s*\\(id\\)\\s+ON\\s+DELETE\\s+CASCADE`,
        'i',
      );

      // Restreint la recherche aux blocs concernant cette table pour l'inline
      const createBlockRegex = new RegExp(
        `CREATE\\s+TABLE[^;]*?public\\.${table}\\s*\\([\\s\\S]*?\\);`,
        'i',
      );
      const createBlock = allSql.match(createBlockRegex)?.[0] || '';

      const hasInline = inlinePattern.test(createBlock);
      const hasAlter = alterPattern.test(allSql);

      expect(
        hasInline || hasAlter,
        `Aucune contrainte ON DELETE CASCADE trouvée pour ${table}.invoice_id → invoices(id)`,
      ).toBe(true);
    });
  }
});
