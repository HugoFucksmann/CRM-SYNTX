import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../../..');
const SCHEMA_PATH = resolve(ROOT, 'supabase/schema.sql');
const MIGRATIONS_DIR = resolve(ROOT, 'supabase/migrations');

describe('SQL migrations and schema.sql structural invariants (Fase 3)', () => {
  const schemaSql = readFileSync(SCHEMA_PATH, 'utf8');
  const migrationFiles = readdirSync(MIGRATIONS_DIR)
    .filter(name => name.endsWith('.sql'))
    .sort();

  it('includes all idempotent migrations with rollback blocks', () => {
    expect(migrationFiles).toEqual([
      '202611240001_sec07b_historial_rls_and_perfiles_email.sql',
      '202611240002_inc03b_archived_at_and_purge.sql',
      '202611240003_arq01_inc01_v2a6b_cascades_and_rpcs.sql',
      '202611240004_perf02_indexes_and_unique_email.sql',
      '202611300001_mensajes_resend_dedupe.sql',
    ]);

    for (const file of migrationFiles) {
      const sql = readFileSync(resolve(MIGRATIONS_DIR, file), 'utf8');
      expect(sql).toMatch(/--\s*ROLLBACK/i);
    }
  });

  it('SEC-07.b: excludes crm_historial_etapas from op_tbls, restricts direct writes, and protects perfiles.email', () => {
    const opTblsMatch = schemaSql.match(/op_tbls\s+text\[\]\s*:=\s*ARRAY\[([\s\S]*?)\];/);
    expect(opTblsMatch).not.toBeNull();
    expect(opTblsMatch?.[1]).not.toContain('crm_historial_etapas');

    expect(schemaSql).toContain('REVOKE INSERT, UPDATE ON public.crm_historial_etapas FROM PUBLIC, anon, authenticated;');
    expect(schemaSql).toContain('CREATE POLICY crm_historial_etapas_delete_admin ON public.crm_historial_etapas');
    expect(schemaSql).toContain('IF OLD.email IS DISTINCT FROM NEW.email THEN');
  });

  it('INC-03.b: defines archived_at columns, sync triggers, and archived_at-based purgar_registros_archivados', () => {
    expect(schemaSql).toContain('CREATE OR REPLACE FUNCTION public.trg_fn_sync_archived_at()');
    expect(schemaSql).toContain('CREATE TRIGGER trg_sync_archived_at');
    expect(schemaSql).toContain('COALESCE(archived_at, created_at) <= v_cutoff');
  });

  it('V2-A6.b & ARQ-01: uses ON DELETE SET NULL for negocio_id FKs and defines all 3 transactional RPCs with fixed search_path', () => {
    // No table definition should have negocio_id ... ON DELETE CASCADE anymore
    expect(schemaSql).not.toMatch(/negocio_id\s+uuid\s+REFERENCES\s+public\.negocios\(id\)\s+ON\s+DELETE\s+CASCADE/i);
    expect(schemaSql).toMatch(/negocio_id\s+uuid\s+REFERENCES\s+public\.negocios\(id\)\s+ON\s+DELETE\s+SET\s+NULL/i);

    for (const rpcName of [
      'iniciar_desarrollo_desde_negocio',
      'archivar_en_cascada',
      'registrar_llamada_y_actividad',
    ]) {
      expect(schemaSql).toContain(`CREATE OR REPLACE FUNCTION public.${rpcName}(`);
      expect(schemaSql).toContain(`GRANT EXECUTE ON FUNCTION public.${rpcName}`);
    }

    // Every SECURITY DEFINER function must set search_path = public, pg_temp
    const sqlWithoutComments = schemaSql.replace(/^--.*$/gm, '');
    const secDefBlocks = sqlWithoutComments.split('SECURITY DEFINER').slice(1);
    expect(secDefBlocks.length).toBeGreaterThanOrEqual(10);
    for (const block of secDefBlocks) {
      const header = block.slice(0, 120);
      expect(header).toContain('SET search_path = public, pg_temp');
    }
  });

  it('PERF-02: defines normalized unique index on contactos email and partial indexes', () => {
    expect(schemaSql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS uq_contactos_email_normalized');
    expect(schemaSql).toContain('ON public.contactos (lower(btrim(email)))');
    expect(schemaSql).toContain('idx_historial_negocio_abierto');
    expect(schemaSql).toContain('WHERE fecha_fin IS NULL');
    expect(schemaSql).toContain('WHERE archivado = false');
  });
});
