import React from 'react';
import { sanitizeExternalUrl } from '../../lib/utils';

export interface SafeExternalLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel'> {
  href?: string | null;
  allowMailto?: boolean;
  allowTel?: boolean;
  assumeHttpsIfMissingProtocol?: boolean;
  fallback?: React.ReactNode;
  renderInvalidAsText?: boolean;
}

export function SafeExternalLink({
  href,
  allowMailto = false,
  allowTel = false,
  assumeHttpsIfMissingProtocol = false,
  fallback,
  renderInvalidAsText = false,
  children,
  className,
  title,
  ...rest
}: SafeExternalLinkProps) {
  const safeHref = sanitizeExternalUrl(href, {
    allowMailto,
    allowTel,
    assumeHttpsIfMissingProtocol,
  });

  if (!safeHref) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    if (renderInvalidAsText) {
      return (
        <span className={className} title={title}>
          {children}
        </span>
      );
    }
    return null;
  }

  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      title={title}
      {...rest}
    >
      {children}
    </a>
  );
}
