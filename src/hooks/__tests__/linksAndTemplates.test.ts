import { describe, it, expect, vi, afterEach } from 'vitest';
import { DEFAULT_CRM_LINKS } from '../../constants/links';
import { renderTemplateText } from '../usePlantillas';
import { resolveEntityLinkIds } from '../useUnifiedProyectos';
import { getStageReferenceDate, getStageSLAStatus } from '../../constants/pipelines';

describe('CRM Links & Dynamic Templates', () => {
  it('provides non-empty configurable placeholders for external links', () => {
    expect(DEFAULT_CRM_LINKS.calcom_link).toMatch(/^https?:\/\//);
    expect(DEFAULT_CRM_LINKS.link_reunion).toMatch(/^https?:\/\//);
    expect(DEFAULT_CRM_LINKS.drive_link).toMatch(/^https?:\/\//);
  });

  it('renders template variables with defaults and explicit overrides', () => {
    const raw =
      'Hola {{nombre}} de {{empresa}}, agenda en {{calcom_link}}, entra a {{link_reunion}} o revisa {{drive_link}}.';
    const renderedDefault = renderTemplateText(raw, {});
    expect(renderedDefault).toContain('Estimado/a');
    expect(renderedDefault).toContain(DEFAULT_CRM_LINKS.calcom_link);
    expect(renderedDefault).toContain(DEFAULT_CRM_LINKS.link_reunion);
    expect(renderedDefault).toContain(DEFAULT_CRM_LINKS.drive_link);

    const renderedCustom = renderTemplateText(raw, {
      nombre: 'Laura',
      empresa: 'SYNTX',
      calcom_link: 'https://cal.com/syntx/laura',
    });
    expect(renderedCustom).toContain('Hola Laura de SYNTX');
    expect(renderedCustom).toContain('https://cal.com/syntx/laura');
  });

  it('inserts $$, $&, nested {{variable}}, and keys with regex special chars safely in a single pass (BUG-04)', () => {
    const raw =
      'Hola {{ nombre }}, total {{monto.final}}, prueba {{a+b}}, extra {{c[0]}}, tel {{telefono}}, proj {{proyecto}}, mail {{email}}';
    const rendered = renderTemplateText(raw, {
      nombre: '{{empresa}}',
      empresa: 'NoReinterpolar',
      'monto.final': '$$100 y $&',
      'a+b': '$`ok$\'',
      'c[0]': 'libre',
      telefono: '+54 11',
      proyecto: 'CRM',
      email: 'a@b.com',
    });

    expect(rendered).toBe(
      'Hola {{empresa}}, total $$100 y $&, prueba $`ok$\', extra libre, tel +54 11, proj CRM, mail a@b.com'
    );
    expect(renderTemplateText('{{constructor}} {{desconocida}}', {})).toBe(
      '{{constructor}} {{desconocida}}'
    );
  });
});

describe('resolveEntityLinkIds — Strict FK separation (negocios vs proyectos)', () => {
  const entities = [
    { id: '11111111-1111-4111-8111-111111111111', pipeline: 'ventas' as const, negocio_id: '11111111-1111-4111-8111-111111111111' },
    { id: '22222222-2222-4222-8222-222222222222', pipeline: 'desarrollo' as const, negocio_id: '33333333-3333-4333-8333-333333333333' },
  ];

  it('maps ventas deal exclusively to negocio_id and clears proyecto_id', () => {
    expect(resolveEntityLinkIds('11111111-1111-4111-8111-111111111111', entities)).toEqual({
      negocio_id: '11111111-1111-4111-8111-111111111111',
      proyecto_id: null,
    });
  });

  it('maps desarrollo project to proyecto_id and its linked negocio_id', () => {
    expect(resolveEntityLinkIds('22222222-2222-4222-8222-222222222222', entities)).toEqual({
      proyecto_id: '22222222-2222-4222-8222-222222222222',
      negocio_id: '33333333-3333-4333-8333-333333333333',
    });
  });

  it('returns null FKs when unlinking or passing empty selection', () => {
    expect(resolveEntityLinkIds('', entities)).toEqual({
      negocio_id: null,
      proyecto_id: null,
    });
  });
});

describe('Stage SLA helpers', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('prioritizes fecha_cambio_etapa over updated_at and created_at', () => {
    expect(
      getStageReferenceDate({
        fecha_cambio_etapa: '2026-05-10T10:00:00Z',
        updated_at: '2026-05-05T10:00:00Z',
        created_at: '2026-05-01T10:00:00Z',
      })
    ).toBe('2026-05-10T10:00:00Z');
  });

  it('computes SLA warning and exceeded status accurately', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-10T12:00:00Z'));

    // 'consulta' SLA limit is 2 days
    const onTime = getStageSLAStatus('consulta', '2026-05-10T11:30:00Z');
    expect(onTime.isExceeded).toBe(false);
    expect(onTime.isWarning).toBe(false);

    const exceeded = getStageSLAStatus('consulta', '2026-05-06T12:00:00Z');
    expect(exceeded.daysInStage).toBe(4);
    expect(exceeded.isExceeded).toBe(true);
  });
});
