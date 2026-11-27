-- ============================================================================
-- SEED MOCK — datos de demostración para ver el CRM con contenido
-- * Re-ejecutable: primero borra el mock anterior (ids 'deadbeef-%') y reinserta.
-- * No toca datos reales. Para quitarlo todo: supabase/seed_mock_cleanup.sql
-- * Fechas relativas a now(): al re-ejecutar, "hoy/mañana/vencida" se refrescan.
-- * No crea plantillas automáticas a propósito: dispararían emails al cambiar
--   de etapa los negocios mock.
-- * Uso: supabase db query --linked -f supabase/seed_mock.sql
-- ============================================================================

-- Id determinista: tabla (t) + número (n) -> deadbeef-000t-4000-8000-00000000000n
CREATE OR REPLACE FUNCTION pg_temp.mid(t int, n int) RETURNS uuid
LANGUAGE sql IMMUTABLE AS $$
  SELECT ('deadbeef-' || lpad(to_hex(t), 4, '0') || '-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
-- Códigos: 1 empresas, 2 contactos, 3 negocios, 4 proyectos, 5 tareas,
--          6 actividades, 7 reuniones, 8 mensajes, 9 documentos,
--          10 identidades, 11 plantillas

-- ---------------------------------------------------------------- limpieza previa
DELETE FROM public.crm_historial_etapas WHERE negocio_id::text LIKE 'deadbeef-%' OR proyecto_id::text LIKE 'deadbeef-%';
DELETE FROM public.mensajes       WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.actividades    WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.tareas         WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.reuniones      WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.crm_documentos WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.proyectos      WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.negocios       WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.contactos_identidades WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.contactos      WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.empresas       WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.crm_plantillas WHERE id::text LIKE 'deadbeef-%';

-- ---------------------------------------------------------------- empresas (6)
INSERT INTO public.empresas (id, nombre, dominio, industria, sector, tamano, cif_nif, sitio_web, email_general, direccion, ciudad, pais, telefono, notas, created_at) VALUES
 (pg_temp.mid(1,1), 'Órbita Logística',      'orbitalogistica.com.ar', 'Logística',   'Transporte',     '51-200', '30-71234567-8', 'https://orbitalogistica.com.ar', 'info@orbitalogistica.com.ar', 'Av. Corrientes 1234', 'Buenos Aires', 'Argentina', '+54 11 4555-0101', 'Flota propia de 80 camiones. Cliente estratégico.', now() - interval '210 days'),
 (pg_temp.mid(1,2), 'Verde Mercado',         'verdemercado.com',       'Retail',      'Alimentos',      '11-50',  '30-70987654-3', 'https://verdemercado.com',       'hola@verdemercado.com',       'Calle Mitre 450',     'Rosario',      'Argentina', '+54 341 555-0202', 'Ecommerce de productos orgánicos.',            now() - interval '180 days'),
 (pg_temp.mid(1,3), 'Altavista Seguros',     'altavistaseguros.com',   'Seguros',     'Finanzas',       '201-500','30-65432198-1', 'https://altavistaseguros.com',   'contacto@altavistaseguros.com','Av. Santa Fe 2200',  'Buenos Aires', 'Argentina', '+54 11 4777-0303', NULL,                                          now() - interval '150 days'),
 (pg_temp.mid(1,4), 'Clínica Santa Elena',   'clinicasantaelena.com',  'Salud',       'Clínicas',       '51-200', '30-60123456-7', 'https://clinicasantaelena.com',  'admin@clinicasantaelena.com', 'Bv. Oroño 800',       'Rosario',      'Argentina', '+54 341 555-0404', 'Proyecto de turnos online en negociación.',    now() - interval '120 days'),
 (pg_temp.mid(1,5), 'Estudio Cruz & Asoc.',  'estudiocruz.com.ar',     'Servicios',   'Legal',          '1-10',   '30-55555555-5', 'https://estudiocruz.com.ar',     'estudio@estudiocruz.com.ar',  'San Martín 321',      'Córdoba',      'Argentina', '+54 351 555-0505', NULL,                                          now() - interval '95 days'),
 (pg_temp.mid(1,6), 'Pampa Foods',           'pampafoods.com',         'Alimentos',   'Manufactura',    '201-500','30-70111222-9', 'https://pampafoods.com',         'ventas@pampafoods.com',       'Ruta 9 km 45',        'Pergamino',    'Argentina', '+54 2477 55-0606', 'Planta industrial; compran por licitación.',   now() - interval '70 days');

-- ---------------------------------------------------------------- contactos (12)
INSERT INTO public.contactos (id, empresa_id, nombre, email, telefono, cargo, empresa, fuente, responsable, recibir_emails_etapas, archivado, created_at) VALUES
 (pg_temp.mid(2,1),  pg_temp.mid(1,1), 'Lucía Fernández',   'lucia.fernandez@mock-crm.test',  '+54 9 11 5555-1001', 'Gerente de Operaciones', 'Órbita Logística',     'Referido',     'Carolina Méndez', true,  false, now() - interval '205 days'),
 (pg_temp.mid(2,2),  pg_temp.mid(1,1), 'Martín Acosta',     'martin.acosta@mock-crm.test',    '+54 9 11 5555-1002', 'CTO',                    'Órbita Logística',     'LinkedIn',     'Carolina Méndez', true,  false, now() - interval '200 days'),
 (pg_temp.mid(2,3),  pg_temp.mid(1,2), 'Camila Ríos',       'camila.rios@mock-crm.test',      '+54 9 341 555-1003', 'Fundadora',              'Verde Mercado',        'Sitio web',    'Diego Paz',       true,  false, now() - interval '175 days'),
 (pg_temp.mid(2,4),  pg_temp.mid(1,3), 'Joaquín Peralta',   'joaquin.peralta@mock-crm.test',  '+54 9 11 5555-1004', 'Jefe de Marketing',      'Altavista Seguros',    'Evento',       'Diego Paz',       true,  false, now() - interval '148 days'),
 (pg_temp.mid(2,5),  pg_temp.mid(1,3), 'Sofía Domínguez',   'sofia.dominguez@mock-crm.test',  '+54 9 11 5555-1005', 'Directora Comercial',    'Altavista Seguros',    'Evento',       'Carolina Méndez', true,  false, now() - interval '147 days'),
 (pg_temp.mid(2,6),  pg_temp.mid(1,4), 'Tomás Berardi',     'tomas.berardi@mock-crm.test',    '+54 9 341 555-1006', 'Administrador',          'Clínica Santa Elena',  'Referido',     'Diego Paz',       true,  false, now() - interval '118 days'),
 (pg_temp.mid(2,7),  pg_temp.mid(1,5), 'Valentina Cruz',    'valentina.cruz@mock-crm.test',   '+54 9 351 555-1007', 'Socia',                  'Estudio Cruz & Asoc.', 'Instagram',    'Carolina Méndez', true,  false, now() - interval '93 days'),
 (pg_temp.mid(2,8),  pg_temp.mid(1,6), 'Nicolás Ibarra',    'nicolas.ibarra@mock-crm.test',   '+54 9 2477 55-1008', 'Gerente General',        'Pampa Foods',          'Llamada fría', 'Diego Paz',       true,  false, now() - interval '68 days'),
 (pg_temp.mid(2,9),  pg_temp.mid(1,6), 'Agustina López',    'agustina.lopez@mock-crm.test',   '+54 9 2477 55-1009', 'Compras',                'Pampa Foods',          'Llamada fría', 'Diego Paz',       false, false, now() - interval '66 days'),
 (pg_temp.mid(2,10), NULL,             'Rodrigo Salas',     'rodrigo.salas@mock-crm.test',    '+54 9 11 5555-1010', 'Consultor independiente','Freelance',            'Sitio web',    'Carolina Méndez', true,  false, now() - interval '30 days'),
 (pg_temp.mid(2,11), pg_temp.mid(1,2), 'Julieta Montes',    'julieta.montes@mock-crm.test',   '+54 9 341 555-1011', 'Marketing',              'Verde Mercado',        'Sitio web',    'Diego Paz',       true,  false, now() - interval '25 days'),
 (pg_temp.mid(2,12), pg_temp.mid(1,5), 'Federico Vera',     'federico.vera@mock-crm.test',    '+54 9 351 555-1012', 'Asociado',               'Estudio Cruz & Asoc.', 'Manual CRM',   'Carolina Méndez', true,  true,  now() - interval '90 days');

INSERT INTO public.contactos_identidades (id, contacto_id, proveedor, identificador_externo) VALUES
 (pg_temp.mid(10,1), pg_temp.mid(2,1), 'linkedin', 'lucia-fernandez-orbita'),
 (pg_temp.mid(10,2), pg_temp.mid(2,8), 'whatsapp', '5492477551008');

-- ---------------------------------------------------------------- negocios (12) — pipeline de ventas
-- Un trigger crea la fila de historial de la etapa actual (fecha_inicio = fecha_cambio_etapa).
INSERT INTO public.negocios (id, contacto_id, empresa_id, nombre_proyecto, etapa, valor, moneda, probabilidad, responsable, motivo_perdida, link_reunion, notas, fecha_inicio, fecha_fin, fecha_cambio_etapa, archivado, created_at) VALUES
 (pg_temp.mid(3,1),  pg_temp.mid(2,1),  pg_temp.mid(1,1), 'Plataforma de seguimiento de flota', 'propuesta_presupuesto', 18000,   'USD', 60,  'Carolina Méndez', NULL, 'https://meet.google.com/mock-abc-defg', 'Pidieron cotización con módulo de alertas por GPS.', current_date + 20, NULL,               now() - interval '6 days',  false, now() - interval '40 days'),
 (pg_temp.mid(3,2),  pg_temp.mid(2,8),  pg_temp.mid(1,6), 'App de pedidos B2B',                 'en_negociacion',        24000,   'USD', 75,  'Diego Paz',       NULL, NULL,                                    'Negocian alcance de integración con su ERP.',        current_date + 30, NULL,               now() - interval '4 days',  false, now() - interval '55 days'),
 (pg_temp.mid(3,3),  pg_temp.mid(2,3),  pg_temp.mid(1,2), 'Rediseño ecommerce',                 'reunion_agendada',      6500,    'USD', 40,  'Diego Paz',       NULL, 'https://meet.google.com/mock-xyz-hijk', NULL,                                                 NULL,              NULL,               now() - interval '2 days',  false, now() - interval '12 days'),
 (pg_temp.mid(3,4),  pg_temp.mid(2,4),  pg_temp.mid(1,3), 'Portal de clientes',                 'consulta',              12000,   'USD', 20,  'Diego Paz',       NULL, NULL,                                    'Primer contacto en evento. Falta relevar necesidades.', NULL,            NULL,               now() - interval '1 day',   false, now() - interval '1 day'),
 (pg_temp.mid(3,5),  pg_temp.mid(2,5),  pg_temp.mid(1,3), 'CRM a medida',                       'propuesta_presupuesto', 9500000, 'ARS', 55,  'Carolina Méndez', NULL, NULL,                                    'Presupuesto en pesos, ajustable por inflación.',      current_date + 45, NULL,               now() - interval '9 days',  false, now() - interval '33 days'),
 (pg_temp.mid(3,6),  pg_temp.mid(2,6),  pg_temp.mid(1,4), 'Sistema de turnos online',           'en_negociacion',        14000,   'USD', 70,  'Diego Paz',       NULL, NULL,                                    'Quieren pago en 3 cuotas.',                           current_date + 25, NULL,               now() - interval '11 days', false, now() - interval '48 days'),
 (pg_temp.mid(3,7),  pg_temp.mid(2,7),  pg_temp.mid(1,5), 'Sitio institucional',                'ganado',                4200,    'EUR', 100, 'Carolina Méndez', NULL, NULL,                                    NULL,                                                  current_date - 60, current_date + 5,   now() - interval '62 days', false, now() - interval '95 days'),
 (pg_temp.mid(3,8),  pg_temp.mid(2,2),  pg_temp.mid(1,1), 'Dashboard logístico',                'ganado',                16500,   'USD', 100, 'Carolina Méndez', NULL, NULL,                                    'Anticipo del 50% cobrado.',                           current_date - 45, current_date + 40,  now() - interval '48 days', false, now() - interval '110 days'),
 (pg_temp.mid(3,9),  pg_temp.mid(2,9),  pg_temp.mid(1,6), 'Tienda online Pampa',                'ganado',                8500,    'USD', 100, 'Diego Paz',       NULL, NULL,                                    NULL,                                                  current_date - 7,  current_date + 70,  now() - interval '8 days',  false, now() - interval '50 days'),
 (pg_temp.mid(3,10), pg_temp.mid(2,11), pg_temp.mid(1,2), 'Landing de campaña',                 'perdido',               2200,    'USD', 0,   'Diego Paz',       'Presupuesto fuera de alcance', NULL,           NULL,                                                  NULL,              NULL,               now() - interval '20 days', false, now() - interval '35 days'),
 (pg_temp.mid(3,11), pg_temp.mid(2,10), NULL,             'Automatización de reportes',         'consulta',              3000,    'USD', 15,  'Carolina Méndez', NULL, NULL,                                    'Consulta entrante por la web.',                       NULL,              NULL,               now() - interval '3 days',  false, now() - interval '3 days'),
 (pg_temp.mid(3,12), pg_temp.mid(2,1),  pg_temp.mid(1,1), 'Migración a la nube',                'perdido',               21000,   'USD', 0,   'Carolina Méndez', 'Eligió proveedor interno', NULL,                NULL,                                                  NULL,              NULL,               now() - interval '75 days', true,  now() - interval '120 days');

-- Historial de etapas previas (las actuales ya las generó el trigger)
INSERT INTO public.crm_historial_etapas (negocio_id, pipeline, etapa, fecha_inicio, fecha_fin, duracion_dias, responsable) VALUES
 (pg_temp.mid(3,1), 'ventas', 'consulta',               now() - interval '40 days', now() - interval '28 days', 12, 'Carolina Méndez'),
 (pg_temp.mid(3,1), 'ventas', 'reunion_agendada',       now() - interval '28 days', now() - interval '6 days',  22, 'Carolina Méndez'),
 (pg_temp.mid(3,2), 'ventas', 'consulta',               now() - interval '55 days', now() - interval '45 days', 10, 'Diego Paz'),
 (pg_temp.mid(3,2), 'ventas', 'reunion_agendada',       now() - interval '45 days', now() - interval '30 days', 15, 'Diego Paz'),
 (pg_temp.mid(3,2), 'ventas', 'propuesta_presupuesto',  now() - interval '30 days', now() - interval '4 days',  26, 'Diego Paz'),
 (pg_temp.mid(3,3), 'ventas', 'consulta',               now() - interval '12 days', now() - interval '2 days',  10, 'Diego Paz'),
 (pg_temp.mid(3,5), 'ventas', 'consulta',               now() - interval '33 days', now() - interval '20 days', 13, 'Carolina Méndez'),
 (pg_temp.mid(3,5), 'ventas', 'reunion_agendada',       now() - interval '20 days', now() - interval '9 days',  11, 'Carolina Méndez'),
 (pg_temp.mid(3,6), 'ventas', 'consulta',               now() - interval '48 days', now() - interval '38 days', 10, 'Diego Paz'),
 (pg_temp.mid(3,6), 'ventas', 'reunion_agendada',       now() - interval '38 days', now() - interval '25 days', 13, 'Diego Paz'),
 (pg_temp.mid(3,6), 'ventas', 'propuesta_presupuesto',  now() - interval '25 days', now() - interval '11 days', 14, 'Diego Paz'),
 (pg_temp.mid(3,7), 'ventas', 'consulta',               now() - interval '95 days', now() - interval '85 days', 10, 'Carolina Méndez'),
 (pg_temp.mid(3,7), 'ventas', 'propuesta_presupuesto',  now() - interval '85 days', now() - interval '70 days', 15, 'Carolina Méndez'),
 (pg_temp.mid(3,7), 'ventas', 'en_negociacion',         now() - interval '70 days', now() - interval '62 days', 8,  'Carolina Méndez'),
 (pg_temp.mid(3,8), 'ventas', 'consulta',               now() - interval '110 days',now() - interval '95 days', 15, 'Carolina Méndez'),
 (pg_temp.mid(3,8), 'ventas', 'propuesta_presupuesto',  now() - interval '95 days', now() - interval '70 days', 25, 'Carolina Méndez'),
 (pg_temp.mid(3,8), 'ventas', 'en_negociacion',         now() - interval '70 days', now() - interval '48 days', 22, 'Carolina Méndez'),
 (pg_temp.mid(3,9), 'ventas', 'consulta',               now() - interval '50 days', now() - interval '40 days', 10, 'Diego Paz'),
 (pg_temp.mid(3,9), 'ventas', 'propuesta_presupuesto',  now() - interval '40 days', now() - interval '20 days', 20, 'Diego Paz'),
 (pg_temp.mid(3,9), 'ventas', 'en_negociacion',         now() - interval '20 days', now() - interval '8 days',  12, 'Diego Paz'),
 (pg_temp.mid(3,10),'ventas', 'consulta',               now() - interval '35 days', now() - interval '28 days', 7,  'Diego Paz'),
 (pg_temp.mid(3,10),'ventas', 'propuesta_presupuesto',  now() - interval '28 days', now() - interval '20 days', 8,  'Diego Paz');

-- ---------------------------------------------------------------- proyectos (5) — pipeline de desarrollo
INSERT INTO public.proyectos (id, negocio_id, contacto_id, empresa_id, nombre, descripcion, etapa, progreso, responsable, presupuesto_total, anticipo_monto, anticipo_porcentaje, anticipo_cobrado, saldo_pendiente, moneda, figma_url, repositorio_url, staging_url, produccion_url, fecha_inicio, fecha_fin_estimada, fecha_entrega_real, fecha_cambio_etapa, created_at) VALUES
 (pg_temp.mid(4,1), pg_temp.mid(3,8), pg_temp.mid(2,2), pg_temp.mid(1,1), 'Dashboard logístico',        'Tablero de KPIs de flota con mapas en vivo y reportes exportables.', 'desarrollo',       55,  'Carolina Méndez', 16500, 8250, 50, true,  8250, 'USD', 'https://figma.com/file/mock-orbita',  'https://github.com/mock/orbita-dashboard',  'https://staging.orbita.mock-crm.test',  NULL, now() - interval '45 days', now() + interval '40 days', NULL, now() - interval '12 days', now() - interval '48 days'),
 (pg_temp.mid(4,2), pg_temp.mid(3,7), pg_temp.mid(2,7), pg_temp.mid(1,5), 'Sitio institucional Cruz',   'Sitio corporativo con blog y formulario de consultas.',               'revision_cliente', 80,  'Carolina Méndez', 4200,  2100, 50, true,  2100, 'EUR', 'https://figma.com/file/mock-cruz',    'https://github.com/mock/cruz-web',          'https://staging.cruz.mock-crm.test',    NULL, now() - interval '60 days', now() + interval '5 days',  NULL, now() - interval '3 days',  now() - interval '62 days'),
 (pg_temp.mid(4,3), pg_temp.mid(3,9), pg_temp.mid(2,9), pg_temp.mid(1,6), 'Tienda online Pampa',        'Ecommerce con catálogo mayorista y pasarela de pago.',                'planificacion',    15,  'Diego Paz',       8500,  4250, 50, false, 8500, 'USD', 'https://figma.com/file/mock-pampa',   NULL,                                        NULL,                                    NULL, now() - interval '7 days',  now() + interval '70 days', NULL, now() - interval '5 days',  now() - interval '8 days'),
 (pg_temp.mid(4,4), NULL,             pg_temp.mid(2,5), pg_temp.mid(1,3), 'Intranet Altavista',         'Intranet para el área comercial con gestión de documentos.',          'ajustes',          90,  'Diego Paz',       11000, 5500, 50, true,  5500, 'USD', 'https://figma.com/file/mock-altavista','https://github.com/mock/altavista-intranet','https://staging.altavista.mock-crm.test', NULL, now() - interval '100 days', now() + interval '10 days', NULL, now() - interval '4 days',  now() - interval '102 days'),
 (pg_temp.mid(4,5), NULL,             pg_temp.mid(2,6), pg_temp.mid(1,4), 'App Clínica v1',             'App para pacientes: turnos, resultados y recordatorios.',             'finalizado',       100, 'Carolina Méndez', 13000, 6500, 50, true,  0,    'USD', 'https://figma.com/file/mock-clinica', 'https://github.com/mock/clinica-app',      'https://staging.clinica.mock-crm.test', 'https://app.clinicasantaelena.mock-crm.test', now() - interval '170 days', now() - interval '30 days', now() - interval '24 days', now() - interval '24 days', now() - interval '172 days');

INSERT INTO public.crm_historial_etapas (proyecto_id, negocio_id, pipeline, etapa, fecha_inicio, fecha_fin, duracion_dias, responsable) VALUES
 (pg_temp.mid(4,1), pg_temp.mid(3,8), 'desarrollo', 'inicio_proyecto', now() - interval '45 days', now() - interval '40 days', 5,  'Carolina Méndez'),
 (pg_temp.mid(4,1), pg_temp.mid(3,8), 'desarrollo', 'planificacion',   now() - interval '40 days', now() - interval '12 days', 28, 'Carolina Méndez'),
 (pg_temp.mid(4,2), pg_temp.mid(3,7), 'desarrollo', 'inicio_proyecto', now() - interval '60 days', now() - interval '55 days', 5,  'Carolina Méndez'),
 (pg_temp.mid(4,2), pg_temp.mid(3,7), 'desarrollo', 'planificacion',   now() - interval '55 days', now() - interval '45 days', 10, 'Carolina Méndez'),
 (pg_temp.mid(4,2), pg_temp.mid(3,7), 'desarrollo', 'desarrollo',      now() - interval '45 days', now() - interval '3 days',  42, 'Carolina Méndez'),
 (pg_temp.mid(4,3), pg_temp.mid(3,9), 'desarrollo', 'inicio_proyecto', now() - interval '7 days',  now() - interval '5 days',  2,  'Diego Paz'),
 (pg_temp.mid(4,4), NULL,             'desarrollo', 'inicio_proyecto', now() - interval '100 days',now() - interval '90 days', 10, 'Diego Paz'),
 (pg_temp.mid(4,4), NULL,             'desarrollo', 'desarrollo',      now() - interval '90 days', now() - interval '30 days', 60, 'Diego Paz'),
 (pg_temp.mid(4,4), NULL,             'desarrollo', 'revision_cliente',now() - interval '30 days', now() - interval '4 days',  26, 'Diego Paz'),
 (pg_temp.mid(4,5), NULL,             'desarrollo', 'inicio_proyecto', now() - interval '170 days',now() - interval '160 days',10, 'Carolina Méndez'),
 (pg_temp.mid(4,5), NULL,             'desarrollo', 'desarrollo',      now() - interval '160 days',now() - interval '60 days', 100,'Carolina Méndez'),
 (pg_temp.mid(4,5), NULL,             'desarrollo', 'entrega',         now() - interval '60 days', now() - interval '24 days', 36, 'Carolina Méndez');

-- ---------------------------------------------------------------- tareas (14)
INSERT INTO public.tareas (id, contacto_id, negocio_id, proyecto_id, titulo, descripcion, estado, prioridad, tipo_tarea, responsable, fecha_vencimiento, completed_at, created_at) VALUES
 (pg_temp.mid(5,1),  pg_temp.mid(2,1),  pg_temp.mid(3,1),  NULL,             'Enviar propuesta final a Órbita',            'Incluir módulo de alertas GPS y cronograma.',           'en_progreso', 'alta',    'comercial',  'Carolina Méndez', now() - interval '1 day',    NULL,                    now() - interval '6 days'),
 (pg_temp.mid(5,2),  pg_temp.mid(2,8),  pg_temp.mid(3,2),  NULL,             'Reunión de alcance con Pampa Foods',         'Definir integración con ERP.',                          'pendiente',   'urgente', 'comercial',  'Diego Paz',       now() + interval '3 hours',  NULL,                    now() - interval '4 days'),
 (pg_temp.mid(5,3),  pg_temp.mid(2,3),  pg_temp.mid(3,3),  NULL,             'Preparar demo de ecommerce',                 NULL,                                                    'pendiente',   'media',   'comercial',  'Diego Paz',       now() + interval '2 days',   NULL,                    now() - interval '2 days'),
 (pg_temp.mid(5,4),  pg_temp.mid(2,4),  pg_temp.mid(3,4),  NULL,             'Llamar a Joaquín para relevar necesidades',  NULL,                                                    'pendiente',   'media',   'comercial',  'Diego Paz',       now() + interval '1 day',    NULL,                    now() - interval '1 day'),
 (pg_temp.mid(5,5),  pg_temp.mid(2,5),  pg_temp.mid(3,5),  NULL,             'Ajustar presupuesto por inflación',          'Recalcular en ARS con índice actualizado.',             'pendiente',   'alta',    'comercial',  'Carolina Méndez', now() - interval '3 days',   NULL,                    now() - interval '9 days'),
 (pg_temp.mid(5,6),  pg_temp.mid(2,6),  pg_temp.mid(3,6),  NULL,             'Enviar opciones de pago en cuotas',          NULL,                                                    'en_progreso', 'alta',    'comercial',  'Diego Paz',       now() + interval '1 day',    NULL,                    now() - interval '5 days'),
 (pg_temp.mid(5,7),  pg_temp.mid(2,2),  pg_temp.mid(3,8),  pg_temp.mid(4,1), 'Integrar mapa en vivo (Mapbox)',             'Capa de vehículos con actualización cada 10 s.',        'en_progreso', 'alta',    'desarrollo', 'Carolina Méndez', now() + interval '5 days',   NULL,                    now() - interval '10 days'),
 (pg_temp.mid(5,8),  pg_temp.mid(2,2),  pg_temp.mid(3,8),  pg_temp.mid(4,1), 'Exportación de reportes a PDF/Excel',        NULL,                                                    'pendiente',   'media',   'desarrollo', 'Carolina Méndez', now() + interval '12 days',  NULL,                    now() - interval '10 days'),
 (pg_temp.mid(5,9),  pg_temp.mid(2,7),  pg_temp.mid(3,7),  pg_temp.mid(4,2), 'Incorporar correcciones del cliente',        'Feedback de la ronda 2 en Notion.',                     'pendiente',   'urgente', 'desarrollo', 'Carolina Méndez', now() - interval '2 days',   NULL,                    now() - interval '4 days'),
 (pg_temp.mid(5,10), pg_temp.mid(2,9),  pg_temp.mid(3,9),  pg_temp.mid(4,3), 'Definir arquitectura y stack de la tienda',  NULL,                                                    'en_progreso', 'media',   'desarrollo', 'Diego Paz',       now() + interval '4 days',   NULL,                    now() - interval '6 days'),
 (pg_temp.mid(5,11), pg_temp.mid(2,5),  NULL,             pg_temp.mid(4,4), 'Corregir permisos de la intranet',           NULL,                                                    'pendiente',   'media',   'desarrollo', 'Diego Paz',       now() + interval '6 days',   NULL,                    now() - interval '4 days'),
 (pg_temp.mid(5,12), pg_temp.mid(2,7),  pg_temp.mid(3,7),  NULL,             'Cobrar anticipo sitio Cruz',                 NULL,                                                    'completada',  'alta',    'general',    'Carolina Méndez', now() - interval '58 days',  now() - interval '59 days', now() - interval '62 days'),
 (pg_temp.mid(5,13), pg_temp.mid(2,6),  NULL,             pg_temp.mid(4,5), 'Acta de entrega App Clínica',                'Firmada por Tomás Berardi.',                            'completada',  'media',   'general',    'Carolina Méndez', now() - interval '25 days',  now() - interval '24 days', now() - interval '40 days'),
 (pg_temp.mid(5,14), pg_temp.mid(2,11), pg_temp.mid(3,10), NULL,             'Seguimiento postventa landing',              'Cliente decidió no avanzar.',                           'cancelada',   'baja',    'comercial',  'Diego Paz',       now() - interval '15 days',  NULL,                    now() - interval '20 days');

-- ---------------------------------------------------------------- reuniones (6)
INSERT INTO public.reuniones (id, contacto_id, negocio_id, proyecto_id, titulo, fecha_inicio, fecha_fin, link, notas, organizador, tipo, created_at) VALUES
 (pg_temp.mid(7,1), pg_temp.mid(2,8),  pg_temp.mid(3,2), NULL,             'Alcance integración ERP — Pampa Foods',  date_trunc('day', now()) + interval '15 hours',          date_trunc('day', now()) + interval '16 hours',          'https://meet.google.com/mock-pam-0001', 'Llevar diagrama de integración.',                  'Diego Paz',       'calcom', now() - interval '4 days'),
 (pg_temp.mid(7,2), pg_temp.mid(2,3),  pg_temp.mid(3,3), NULL,             'Demo rediseño ecommerce — Verde Mercado',date_trunc('day', now()) + interval '1 day 10 hours',   date_trunc('day', now()) + interval '1 day 11 hours',    'https://meet.google.com/mock-ver-0002', NULL,                                                'Diego Paz',       'calcom', now() - interval '2 days'),
 (pg_temp.mid(7,3), pg_temp.mid(2,2),  pg_temp.mid(3,8), pg_temp.mid(4,1), 'Review semanal — Dashboard logístico',  date_trunc('day', now()) + interval '2 days 11 hours',   date_trunc('day', now()) + interval '2 days 12 hours',   'https://meet.google.com/mock-orb-0003', 'Revisar avance del mapa en vivo.',                  'Carolina Méndez', 'manual', now() - interval '9 days'),
 (pg_temp.mid(7,4), pg_temp.mid(2,6),  pg_temp.mid(3,6), NULL,             'Negociación condiciones — Santa Elena',  date_trunc('day', now()) + interval '5 days 16 hours',   date_trunc('day', now()) + interval '5 days 17 hours',   'https://meet.google.com/mock-san-0004', NULL,                                                'Diego Paz',       'manual', now() - interval '1 day'),
 (pg_temp.mid(7,5), pg_temp.mid(2,1),  pg_temp.mid(3,1), NULL,             'Presentación de propuesta — Órbita',     date_trunc('day', now()) - interval '6 days' + interval '14 hours', date_trunc('day', now()) - interval '6 days' + interval '15 hours', 'https://meet.google.com/mock-orb-0005', 'Quedaron en revisar el módulo de alertas.',        'Carolina Méndez', 'calcom', now() - interval '12 days'),
 (pg_temp.mid(7,6), pg_temp.mid(2,7),  pg_temp.mid(3,7), pg_temp.mid(4,2), 'Revisión de diseño — Sitio Cruz',        date_trunc('day', now()) - interval '10 days' + interval '11 hours',date_trunc('day', now()) - interval '10 days' + interval '12 hours','https://meet.google.com/mock-cru-0006', 'Pidieron cambiar paleta de colores.',               'Carolina Méndez', 'manual', now() - interval '15 days');

-- ---------------------------------------------------------------- actividades (14)
INSERT INTO public.actividades (id, contacto_id, negocio_id, proyecto_id, tipo, direccion, titulo, descripcion, responsable, is_pinned, completada, fecha) VALUES
 (pg_temp.mid(6,1),  pg_temp.mid(2,1),  pg_temp.mid(3,1), NULL,             'reunion',      NULL,       'Presentación de propuesta a Órbita',        'Lucía y Martín revisaron el alcance. Interés alto en alertas GPS.',                 'Carolina Méndez', true,  true, now() - interval '6 days'),
 (pg_temp.mid(6,2),  pg_temp.mid(2,1),  pg_temp.mid(3,1), NULL,             'cambio_etapa', NULL,       'Etapa: Reunión agendada → Propuesta',       NULL,                                                                                'Carolina Méndez', false, true, now() - interval '6 days'),
 (pg_temp.mid(6,3),  pg_temp.mid(2,8),  pg_temp.mid(3,2), NULL,             'llamada',      'saliente', 'Llamada de seguimiento con Nicolás',        'Confirmó presupuesto aprobado internamente; falta definir integración.',            'Diego Paz',       false, true, now() - interval '5 days'),
 (pg_temp.mid(6,4),  pg_temp.mid(2,8),  pg_temp.mid(3,2), NULL,             'cambio_etapa', NULL,       'Etapa: Propuesta → Negociación',            NULL,                                                                                'Diego Paz',       false, true, now() - interval '4 days'),
 (pg_temp.mid(6,5),  pg_temp.mid(2,3),  pg_temp.mid(3,3), NULL,             'nota',         NULL,       'Necesidades de Verde Mercado',              'Quieren mejorar conversión del checkout y sumar suscripciones.',                    'Diego Paz',       true,  true, now() - interval '3 days'),
 (pg_temp.mid(6,6),  pg_temp.mid(2,4),  pg_temp.mid(3,4), NULL,             'email',        'entrante', 'Consulta inicial desde evento',             'Joaquín pidió info sobre portales de autogestión para asegurados.',                 'Diego Paz',       false, true, now() - interval '1 day'),
 (pg_temp.mid(6,7),  pg_temp.mid(2,5),  pg_temp.mid(3,5), NULL,             'seguimiento',  'saliente', 'Seguimiento de presupuesto CRM',            'Sofía pidió ajustar en pesos. Pendiente nueva versión.',                            'Carolina Méndez', false, false,now() - interval '8 days'),
 (pg_temp.mid(6,8),  pg_temp.mid(2,6),  pg_temp.mid(3,6), NULL,             'llamada',      'entrante', 'Tomás consulta por cuotas',                 'Pregunta si se puede pagar en 3 cuotas sin interés.',                               'Diego Paz',       false, true, now() - interval '10 days'),
 (pg_temp.mid(6,9),  pg_temp.mid(2,7),  pg_temp.mid(3,7), pg_temp.mid(4,2), 'reunion',      NULL,       'Revisión de diseño con Valentina',          'Cambios de paleta y tipografía. Aprobó estructura.',                                'Carolina Méndez', false, true, now() - interval '10 days'),
 (pg_temp.mid(6,10), pg_temp.mid(2,2),  pg_temp.mid(3,8), pg_temp.mid(4,1), 'nota',         NULL,       'Decisión técnica: Mapbox sobre Google Maps', 'Menor costo para el volumen de la flota y estilos personalizables.',                'Carolina Méndez', true,  true, now() - interval '15 days'),
 (pg_temp.mid(6,11), pg_temp.mid(2,9),  pg_temp.mid(3,9), pg_temp.mid(4,3), 'cambio_etapa', NULL,       'Proyecto iniciado: Tienda online Pampa',    NULL,                                                                                'Diego Paz',       false, true, now() - interval '7 days'),
 (pg_temp.mid(6,12), pg_temp.mid(2,6),  NULL,             pg_temp.mid(4,5), 'nota',         NULL,       'Entrega final App Clínica',                 'Se firmó el acta de entrega. Cliente conforme, interesado en mantenimiento.',       'Carolina Méndez', false, true, now() - interval '24 days'),
 (pg_temp.mid(6,13), pg_temp.mid(2,11), pg_temp.mid(3,10), NULL,            'nota',         NULL,       'Negocio perdido: Landing de campaña',       'Motivo: presupuesto fuera de alcance. Retomar el próximo trimestre.',               'Diego Paz',       false, true, now() - interval '20 days'),
 (pg_temp.mid(6,14), pg_temp.mid(2,10), pg_temp.mid(3,11), NULL,            'email',        'entrante', 'Consulta por automatización de reportes',   'Rodrigo necesita consolidar reportes semanales de 3 fuentes.',                      'Carolina Méndez', false, true, now() - interval '3 days');

-- ---------------------------------------------------------------- mensajes (inbox)
INSERT INTO public.mensajes (id, contacto_id, negocio_id, proyecto_id, canal, direccion, asunto, contenido, leido, metadata, created_at) VALUES
 -- Órbita (Lucía): hilo con respuesta pendiente
 (pg_temp.mid(8,1),  pg_temp.mid(2,1), pg_temp.mid(3,1), NULL, 'email',   'outbound', 'Propuesta plataforma de flota',     E'Hola Lucía,\n\nTe adjunto la propuesta con el alcance que conversamos. Cualquier duda, me avisás.\n\nSaludos,\nCarolina', true,  '{"asunto":"Propuesta plataforma de flota","envio_real":false}', now() - interval '6 days'),
 (pg_temp.mid(8,2),  pg_temp.mid(2,1), pg_temp.mid(3,1), NULL, 'email',   'inbound',  'Re: Propuesta plataforma de flota', E'Carolina, gracias. Lo vemos con Martín y te confirmamos. ¿Se puede sumar un módulo de mantenimiento preventivo?', true,  '{"asunto":"Re: Propuesta plataforma de flota"}',                 now() - interval '4 days'),
 (pg_temp.mid(8,3),  pg_temp.mid(2,1), pg_temp.mid(3,1), NULL, 'email',   'inbound',  'Consulta adicional sobre alertas',   E'Una más: ¿las alertas pueden llegar por WhatsApp además de email?',                                                false, '{"asunto":"Consulta adicional sobre alertas"}',                  now() - interval '5 hours'),
 -- Pampa (Nicolás)
 (pg_temp.mid(8,4),  pg_temp.mid(2,8), pg_temp.mid(3,2), NULL, 'llamada', 'outbound', NULL,                                  'Llamada de seguimiento: presupuesto aprobado, falta definir integración con ERP.',                                    true,  '{"duracion_minutos":18,"telefono":"+54 9 2477 55-1008"}',         now() - interval '5 days'),
 (pg_temp.mid(8,5),  pg_temp.mid(2,8), pg_temp.mid(3,2), NULL, 'email',   'outbound', 'Agenda reunión de alcance',           E'Nicolás, ¿te queda bien hoy a las 15 para revisar el alcance de la integración?',                                    true,  '{"asunto":"Agenda reunión de alcance","envio_real":false}',      now() - interval '2 days'),
 (pg_temp.mid(8,6),  pg_temp.mid(2,8), pg_temp.mid(3,2), NULL, 'email',   'inbound',  'Re: Agenda reunión de alcance',       E'Perfecto, hoy 15 hs. Va a estar también el responsable de sistemas.',                                                true,  '{"asunto":"Re: Agenda reunión de alcance"}',                     now() - interval '1 day'),
 -- Verde Mercado (Camila)
 (pg_temp.mid(8,7),  pg_temp.mid(2,3), pg_temp.mid(3,3), NULL, 'email',   'inbound',  'Quiero rediseñar mi tienda',          E'Hola! Vi su trabajo y quisiera rediseñar el ecommerce de Verde Mercado. ¿Podemos hablar?',                           true,  '{"asunto":"Quiero rediseñar mi tienda"}',                        now() - interval '12 days'),
 (pg_temp.mid(8,8),  pg_temp.mid(2,3), pg_temp.mid(3,3), NULL, 'email',   'outbound', 'Re: Quiero rediseñar mi tienda',      E'¡Hola Camila! Claro, agendemos una demo. ¿Te va mañana a las 10?',                                                   true,  '{"asunto":"Re: Quiero rediseñar mi tienda","envio_real":false}', now() - interval '2 days'),
 (pg_temp.mid(8,9),  pg_temp.mid(2,3), pg_temp.mid(3,3), NULL, 'email',   'inbound',  'Re: Quiero rediseñar mi tienda',      E'Mañana 10 va perfecto. ¡Gracias!',                                                                                   false, '{"asunto":"Re: Quiero rediseñar mi tienda"}',                    now() - interval '3 hours'),
 -- Altavista (Joaquín) — sin responder
 (pg_temp.mid(8,10), pg_temp.mid(2,4), pg_temp.mid(3,4), NULL, 'email',   'inbound',  'Info portal de autogestión',          E'Buenas, nos interesa un portal donde los asegurados vean pólizas y descarguen documentación. ¿Pueden pasarme referencias?', false, '{"asunto":"Info portal de autogestión"}',                    now() - interval '1 day'),
 -- Altavista (Sofía) — presupuesto en pesos
 (pg_temp.mid(8,11), pg_temp.mid(2,5), pg_temp.mid(3,5), NULL, 'email',   'outbound', 'Presupuesto CRM a medida',            E'Sofía, te envío el presupuesto en pesos. Está sujeto a ajuste por inflación mensual.',                               true,  '{"asunto":"Presupuesto CRM a medida","envio_real":false}',       now() - interval '9 days'),
 (pg_temp.mid(8,12), pg_temp.mid(2,5), pg_temp.mid(3,5), NULL, 'email',   'inbound',  'Re: Presupuesto CRM a medida',        E'Gracias. ¿Pueden ajustarlo con el índice actual y reenviarlo?',                                                      false, '{"asunto":"Re: Presupuesto CRM a medida"}',                      now() - interval '8 days'),
 -- Santa Elena (Tomás)
 (pg_temp.mid(8,13), pg_temp.mid(2,6), pg_temp.mid(3,6), NULL, 'llamada', 'inbound',  NULL,                                  'Consultó por pago en 3 cuotas sin interés. Quedé en enviar opciones.',                                                true,  '{"duracion_minutos":9,"telefono":"+54 9 341 555-1006"}',         now() - interval '10 days'),
 -- Cruz (Valentina) — proyecto
 (pg_temp.mid(8,14), pg_temp.mid(2,7), pg_temp.mid(3,7), pg_temp.mid(4,2), 'email', 'outbound', 'Staging listo para revisión',   E'Valentina, ya está el sitio en staging con los cambios de la ronda 1. Esperamos tu feedback.',                       true,  '{"asunto":"Staging listo para revisión","envio_real":false}',    now() - interval '6 days'),
 (pg_temp.mid(8,15), pg_temp.mid(2,7), pg_temp.mid(3,7), pg_temp.mid(4,2), 'email', 'inbound',  'Re: Staging listo para revisión', E'Muy lindo! Te paso unas correcciones menores en un documento. La sección de equipo necesita nuevas fotos.',         false, '{"asunto":"Re: Staging listo para revisión"}',                  now() - interval '2 days'),
 -- Rodrigo (consulta nueva)
 (pg_temp.mid(8,16), pg_temp.mid(2,10),pg_temp.mid(3,11),NULL, 'email',   'inbound',  'Automatización de reportes',          E'Hola, necesito consolidar reportes semanales de 3 fuentes distintas. ¿Lo pueden resolver?',                          false, '{"asunto":"Automatización de reportes"}',                        now() - interval '3 days');

-- ---------------------------------------------------------------- documentos (6) — totales los calcula el trigger
INSERT INTO public.crm_documentos (id, contacto_id, negocio_id, proyecto_id, numero_documento, titulo, tipo, moneda, descuento_porcentaje, items, estado, notas, terminos_condiciones, fecha_emision, fecha_vencimiento, created_at) VALUES
 (pg_temp.mid(9,1), pg_temp.mid(2,1), pg_temp.mid(3,1), NULL,
  'PRES-2026-001', 'Presupuesto — Plataforma de seguimiento de flota', 'presupuesto', 'USD', 5,
  '[{"id":"i1","descripcion":"Relevamiento y diseño UX","cantidad":1,"precio_unitario":3000,"total":3000},
    {"id":"i2","descripcion":"Desarrollo backend y API","cantidad":1,"precio_unitario":7500,"total":7500},
    {"id":"i3","descripcion":"Desarrollo web de seguimiento","cantidad":1,"precio_unitario":5500,"total":5500},
    {"id":"i4","descripcion":"Módulo de alertas GPS","cantidad":1,"precio_unitario":3000,"total":3000}]'::jsonb,
  'enviado', 'Válido por 30 días.', '50% de anticipo, 50% contra entrega.', current_date - 6, current_date + 24, now() - interval '6 days'),
 (pg_temp.mid(9,2), pg_temp.mid(2,8), pg_temp.mid(3,2), NULL,
  'PRES-2026-002', 'Presupuesto — App de pedidos B2B', 'presupuesto', 'USD', 0,
  '[{"id":"i1","descripcion":"App web de pedidos (catálogo, carrito, historial)","cantidad":1,"precio_unitario":15000,"total":15000},
    {"id":"i2","descripcion":"Integración con ERP","cantidad":1,"precio_unitario":6000,"total":6000},
    {"id":"i3","descripcion":"Capacitación y puesta en marcha","cantidad":1,"precio_unitario":3000,"total":3000}]'::jsonb,
  'enviado', NULL, '40% de anticipo, 30% a mitad de proyecto, 30% contra entrega.', current_date - 30, current_date + 5, now() - interval '30 days'),
 (pg_temp.mid(9,3), pg_temp.mid(2,5), pg_temp.mid(3,5), NULL,
  'PRES-2026-003', 'Presupuesto — CRM a medida', 'presupuesto', 'ARS', 10,
  '[{"id":"i1","descripcion":"Análisis y diseño","cantidad":1,"precio_unitario":1500000,"total":1500000},
    {"id":"i2","descripcion":"Desarrollo del CRM","cantidad":1,"precio_unitario":6500000,"total":6500000},
    {"id":"i3","descripcion":"Migración de datos","cantidad":1,"precio_unitario":1500000,"total":1500000}]'::jsonb,
  'borrador', 'Pendiente de actualizar por inflación.', NULL, current_date - 9, current_date + 21, now() - interval '9 days'),
 (pg_temp.mid(9,4), pg_temp.mid(2,7), pg_temp.mid(3,7), pg_temp.mid(4,2),
  'PRES-2026-004', 'Presupuesto — Sitio institucional', 'presupuesto', 'EUR', 0,
  '[{"id":"i1","descripcion":"Diseño y desarrollo de sitio (8 secciones)","cantidad":1,"precio_unitario":3200,"total":3200},
    {"id":"i2","descripcion":"Blog con gestor de contenidos","cantidad":1,"precio_unitario":1000,"total":1000}]'::jsonb,
  'aprobado', NULL, '50% de anticipo, 50% contra entrega.', current_date - 80, current_date - 50, now() - interval '80 days'),
 (pg_temp.mid(9,5), pg_temp.mid(2,11), pg_temp.mid(3,10), NULL,
  'PRES-2026-005', 'Presupuesto — Landing de campaña', 'presupuesto', 'USD', 0,
  '[{"id":"i1","descripcion":"Diseño y desarrollo de landing","cantidad":1,"precio_unitario":1800,"total":1800},
    {"id":"i2","descripcion":"Integración con analítica","cantidad":1,"precio_unitario":400,"total":400}]'::jsonb,
  'rechazado', 'Rechazado por presupuesto.', NULL, current_date - 28, current_date - 14, now() - interval '28 days'),
 (pg_temp.mid(9,6), pg_temp.mid(2,6), NULL, pg_temp.mid(4,5),
  'ACTA-2026-001', 'Acta de entrega — App Clínica v1', 'acta_entrega', 'USD', 0,
  '[]'::jsonb,
  'aprobado', 'Firmada por Tomás Berardi.', NULL, current_date - 24, NULL, now() - interval '24 days');

-- ---------------------------------------------------------------- plantillas de respuesta (4)
INSERT INTO public.crm_plantillas (id, titulo, canal, categoria, atajo, asunto, cuerpo, tags) VALUES
 (pg_temp.mid(11,1), 'Seguimiento de propuesta', 'email', 'seguimiento', '/seguimiento', 'Seguimiento de nuestra propuesta',
  E'Hola {{nombre}},\n\n¿Pudiste revisar la propuesta que te enviamos? Estamos disponibles para resolver cualquier duda.\n\nSaludos,\n{{responsable}}', ARRAY['propuesta','seguimiento']),
 (pg_temp.mid(11,2), 'Confirmación de reunión', 'email', 'reunion', '/reunion', 'Confirmación de reunión',
  E'Hola {{nombre}},\n\nTe confirmo nuestra reunión. Te dejo el link para conectarte.\n\nNos vemos,\n{{responsable}}', ARRAY['reunion']),
 (pg_temp.mid(11,3), 'Bienvenida a nuevo proyecto', 'email', 'cierre', '/bienvenida', 'Comenzamos tu proyecto',
  E'Hola {{nombre}},\n\n¡Gracias por confiar en nosotros! Ya iniciamos tu proyecto. En los próximos días te contactaremos para el kickoff.\n\n{{responsable}}', ARRAY['proyecto','onboarding']),
 (pg_temp.mid(11,4), 'Guion de llamada inicial', 'llamada', 'seguimiento', '/guion', NULL,
  E'1. Presentación y contexto\n2. ¿Qué problema quieren resolver?\n3. ¿Tienen presupuesto y plazos?\n4. ¿Quién decide?\n5. Próximo paso y fecha', ARRAY['llamada','descubrimiento']);
