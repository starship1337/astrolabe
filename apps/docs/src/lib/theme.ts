/** The docs site theme (Starlight writes `light` or `dark` on `<html data-theme>`), now and on every change. */
export type SiteTheme = 'light' | 'dark';

export function siteTheme(): SiteTheme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Calls `apply` with the site theme right away and whenever the reader switches it. */
export function followSiteTheme(apply: (theme: SiteTheme) => void): void {
  apply(siteTheme());
  new MutationObserver(() => apply(siteTheme())).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}
