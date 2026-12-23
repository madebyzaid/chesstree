import { PIECES } from './enCroissantAssets';

/** Shared by the main board and the hover preview. */
export const LIGHT_SQUARE = '#e9ecef';
export const DARK_SQUARE = '#868e96';

export const STAUNTY = Object.fromEntries(
  Object.entries(PIECES).map(([key, url]) => [
    key,
    () => (
      <div style={{ width: '100%', aspectRatio: '1', background: `url("${url}") center / cover` }} />
    ),
  ]),
);
