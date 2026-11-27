import { describe, it, expect } from 'vitest';
import { buildEmailPreviewHtml, escapeHtml } from '../emailPreview';

describe('buildEmailPreviewHtml', () => {
  it('renders subject, body with line breaks and the commercial header', () => {
    const html = buildEmailPreviewHtml({ subject: 'Propuesta', body: 'Hola\nMundo' });
    expect(html).toContain('SYNTX SOFTWARE');
    expect(html).toContain('Comunicación comercial');
    expect(html).toContain('<h3');
    expect(html).toContain('Propuesta');
    expect(html).toContain('Hola<br/>Mundo');
    expect(html).toContain('Enviado desde SYNTX CRM');
  });

  it('escapes HTML in every user-controlled field like the server does', () => {
    const html = buildEmailPreviewHtml({
      subject: '<script>alert(1)</script>',
      body: '<img src=x onerror=alert(1)>',
      projectRef: '"><b>x</b>',
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('&quot;&gt;&lt;b&gt;x&lt;/b&gt;');
  });

  it('shows the project reference only when provided', () => {
    expect(buildEmailPreviewHtml({ subject: 'a', body: 'b' })).not.toContain('Ref. Proyecto');
    expect(buildEmailPreviewHtml({ subject: 'a', body: 'b', projectRef: 'Portal' })).toContain(
      'Ref. Proyecto:</strong> Portal',
    );
  });

  it('switches header and footer for automatic emails', () => {
    const html = buildEmailPreviewHtml({
      subject: 'a',
      body: 'b',
      isAuto: true,
      recipientName: 'Laura',
    });
    expect(html).toContain('Notificación de avance de proyecto');
    expect(html).toContain('Mensaje emitido automáticamente desde SYNTX CRM para Laura.');
  });
});

describe('escapeHtml', () => {
  it('escapes the five dangerous characters', () => {
    expect(escapeHtml(`& < > " '`)).toBe('&amp; &lt; &gt; &quot; &#39;');
  });
});
