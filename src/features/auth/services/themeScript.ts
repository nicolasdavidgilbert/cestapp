/**
 * Runs before the first paint, so the page never shows in the other theme. The
 * key and the default are those of themePreference.ts, which cannot be imported
 * from the server because it loads the native plugins.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('cesta_theme_preference')}catch(e){}document.documentElement.classList.toggle('dark',t!=='light')`
