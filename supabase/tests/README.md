# Tests de Integración SQL / RLS — SYNTX CRM (`CAL-01.b`)

Este directorio contiene las pruebas automatizadas a nivel de PostgreSQL / Supabase para verificar políticas RLS por rol (`admin`, `agent`, `viewer`), triggers de auditoría/historial/totales, índices únicos y RPCs transaccionales.

## Ejecución local con Supabase CLI o `psql`

1. Aplica el esquema completo o las migraciones pendientes en un entorno local o de **staging** (nunca ejecutar pruebas destructivas en producción; el script usa `BEGIN; ... ROLLBACK;` por seguridad):

```bash
# Opción A: Supabase CLI local
supabase start
supabase db reset
psql "$(supabase status -o env | grep DB_URL | cut -d= -f2-)" -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_triggers.test.sql

# Opción B: Conexión psql directa contra staging
psql "$SUPABASE_STAGING_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_triggers.test.sql
```

2. Orden recomendado de migraciones sobre bases existentes:
   1. Ejecutar en solo lectura `supabase/checks/check_duplicate_emails_contactos.sql` para confirmar `grupos_duplicados = 0`.
   2. Aplicar en orden `supabase/migrations/202611240001_*.sql` → `202611240004_*.sql`.
   3. Ejecutar `supabase/tests/rls_and_triggers.test.sql` y confirmar el mensaje `OK: Todos los tests SQL/RLS/Triggers/RPCs de CAL-01.b pasaron correctamente.`.
