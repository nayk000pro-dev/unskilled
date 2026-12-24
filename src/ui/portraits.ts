/** Tremblin, le cartographe peureux : lunettes rondes, moustache et goutte de sueur. */
export const TREMBLIN = `<svg viewBox="0 0 64 64" stroke="#2b1d3a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
  <path d="M10 62c1-14 11-18 22-18s21 4 22 18z" fill="#5b7f9e"/><circle cx="32" cy="29" r="17" fill="#f6cfa6"/>
  <path d="M12 21c4-14 36-14 40 0l4 4H8z" fill="#8a5a3c"/><path d="M24 11l6 5 7-6" fill="none" stroke="#ffe27a"/>
  <circle cx="25" cy="30" r="6.5" fill="#fff"/><circle cx="40" cy="30" r="6.5" fill="#fff"/><path d="M31.500 30h2"/><circle cx="26" cy="31" r="1.600" fill="#2b1d3a"/><circle cx="39" cy="31" r="1.600" fill="#2b1d3a"/>
  <path d="M23 40c3-3 6-3 9 0 3-3 6-3 9 0" fill="none" stroke="#8a5a3c" stroke-width="4"/><path d="M53 27c-4 6-3 9 0 9s4-3 0-9z" fill="#9be7ff" stroke-width="2"/></svg>`;

/** Bourrasse, la forgeronne bougonne : foulard, sourcils froncés, joues noircies. */
const BOURRASSE = `<svg viewBox="0 0 64 64" stroke="#2b1d3a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
  <path d="M8 62c0-15 11-19 24-19s24 4 24 19z" fill="#6d5a86"/><path d="M21 46h22v16H21z" fill="#8a5a3c"/><circle cx="32" cy="29" r="18" fill="#d99a6c"/>
  <path d="M13 25c0-22 38-22 38 0-10-6-28-6-38 0z" fill="#5f8fc9"/><path d="M50 22l9-4-1 9-8 0z" fill="#5f8fc9"/><path d="M22 14c6-3 14-3 20 0" fill="none" stroke="#cfe0ff"/>
  <path d="M19 26l9 4M45 26l-9 4" stroke-width="4"/><circle cx="25" cy="33" r="2" fill="#2b1d3a"/><circle cx="39" cy="33" r="2" fill="#2b1d3a"/>
  <path d="M26 42c4-3 8-3 12 0" fill="none"/><path d="M16 37l5 2M44 39l4-3" stroke="#5a4038"/></svg>`;

/** Distrel, herboriste distrait : cheveux en broussaille, feuille sur la tête, regards qui divergent. */
const DISTREL = `<svg viewBox="0 0 64 64" stroke="#2b1d3a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
  <path d="M12 62c1-14 9-18 20-18s19 4 20 18z" fill="#5fa06a"/><circle cx="32" cy="30" r="16" fill="#f3d3b3"/>
  <path d="M14 30c-6-6-1-12 2-13-1-6 6-9 10-7 3-5 11-5 14-1 6-2 11 3 9 8 5 2 6 9 1 13-2-7-7-9-12-8-8 1-19-1-24 8z" fill="#e6e0f0"/>
  <path d="M33 9c0-7 7-8 12-6-1 6-6 9-12 6z" fill="#8fd06a"/><path d="M33 9l6-3" fill="none" stroke-width="2"/>
  <circle cx="26" cy="32" r="4.500" fill="#fff"/><circle cx="39" cy="32" r="4.500" fill="#fff"/><circle cx="24.500" cy="31" r="1.600" fill="#2b1d3a"/><circle cx="41" cy="33.500" r="1.600" fill="#2b1d3a"/>
  <path d="M26 40c4 4 9 3 12-1" fill="none"/></svg>`;

export const PORTRAITS = { forge: BOURRASSE, jardin: DISTREL, tour: TREMBLIN };
