/** Light/dark theme: the choice lives in localStorage; "system" follows the OS. */
export type ThemeChoice = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "ff:theme";
/** Fired on window after the choice changes in this tab (the storage event covers other tabs). */
export const THEME_CHANGE_EVENT = "ff:theme-change";

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * Runs in <head> before first paint, so a saved dark theme never flashes light.
 * It also keeps "system" in step with the OS while the page is open.
 * Only the first run in a page load does anything (ThemeInit may start it again).
 */
export const themeInitScript = `(function(){
if(window.__ffThemeStarted)return;window.__ffThemeStarted=true;
var k=${JSON.stringify(THEME_STORAGE_KEY)},m=window.matchMedia("(prefers-color-scheme: dark)");
function choice(){try{return localStorage.getItem(k)}catch(e){return null}}
function apply(){var c=choice(),d=c==="dark"||(c!=="light"&&m.matches),r=document.documentElement;
r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}
apply();
m.addEventListener("change",apply);
window.addEventListener("storage",function(e){if(e.key===k)apply()});
window.addEventListener(${JSON.stringify(THEME_CHANGE_EVENT)},apply);
})();`;
