export type AppLang = 'ar' | 'en' | 'fr' | 'es';

export const LANG_META: Record<AppLang, { label: string; dir: 'rtl' | 'ltr' }> = {
  ar: { label: 'العربية', dir: 'rtl' },
  en: { label: 'English', dir: 'ltr' },
  fr: { label: 'Français', dir: 'ltr' },
  es: { label: 'Español', dir: 'ltr' },
};

const EXTRA_DICT: Record<string, { fr: string; es: string }> = {
  'Rtiqa World — Knowledge Arena': { fr: 'Rtiqa World — Arène du Savoir', es: 'Rtiqa World — Arena del Saber' },
  'Board Rtiqa Skyship': { fr: 'Embarquer dans le Skyship', es: 'Abordar el Skyship' },
  'Start Free Explore': { fr: 'Exploration libre', es: 'Exploración libre' },
  'Global Hub': { fr: 'Hub Mondial', es: 'Centro Global' },
  'Customize': { fr: 'Personnaliser', es: 'Personalizar' },
  'Settings': { fr: 'Paramètres', es: 'Ajustes' },
  'Select Map': { fr: 'Choisir la carte', es: 'Elegir mapa' },
  'Match Mode': { fr: 'Mode de jeu', es: 'Modo de juego' },
  'Solo': { fr: 'Solo', es: 'Solo' },
  'Duo': { fr: 'Duo', es: 'Dúo' },
  'Squad': { fr: 'Escouade', es: 'Escuadra' },
  'Explore': { fr: 'Explorer', es: 'Explorar' },
  'Close': { fr: 'Fermer', es: 'Cerrar' },
  'Play Again': { fr: 'Rejouer', es: 'Jugar de nuevo' },
  'Lobby': { fr: 'Salon', es: 'Sala' },
  'Jump Now (Space)': { fr: 'Sauter (Espace)', es: 'Saltar (Espacio)' },
  'Open Parachute (Space)': { fr: 'Ouvrir le parachute (Espace)', es: 'Abrir paracaídas (Espacio)' },
  'Install App': { fr: 'Installer l’app', es: 'Instalar app' },
  'My Home': { fr: 'Ma Maison', es: 'Mi Hogar' },
  'Explorer Home': { fr: 'Maison de l’Explorateur', es: 'Hogar del Explorador' },
  'Chemistry Lab': { fr: 'Labo de Chimie', es: 'Lab. de Química' },
  'Rover Coding': { fr: 'Programmation Rover', es: 'Programación Rover' },
  'Heritage Cipher': { fr: 'Chiffrement Patrimoine', es: 'Cifrado Patrimonio' },
};

export function translateUI(lang: AppLang, ar: string, en: string): string {
  if (lang === 'ar') return ar;
  if (lang === 'fr') return EXTRA_DICT[en]?.fr ?? en;
  if (lang === 'es') return EXTRA_DICT[en]?.es ?? en;
  return en;
}
