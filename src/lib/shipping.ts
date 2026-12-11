/**
 * Tarifa fija de envío en pesos argentinos (ARS) alineada con Google Merchant Center.
 * En Trelew (Chubut, CP 9100) el envío es gratuito ($0).
 */
export const FLAT_SHIPPING_RATE_ARS = 6500;

export interface ShippingLocation {
  localidad?: string | null;
  ciudad?: string | null;
  codigo_postal?: string | null;
  postal_code?: string | null;
}

function normalizeText(value?: string | null): string {
  if (!value) return '';
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function isTrelewLocation(location?: ShippingLocation | null): boolean {
  if (!location) return false;

  const localidad = normalizeText(location.localidad);
  const ciudad = normalizeText(location.ciudad);
  if (localidad.includes('trelew') || ciudad.includes('trelew')) {
    return true;
  }

  const cpDigits = (location.codigo_postal || location.postal_code || '').replace(/\D/g, '');
  if (cpDigits === '9100') {
    return true;
  }

  return false;
}

export function getShippingCostForLocation(location?: ShippingLocation | null): number {
  return isTrelewLocation(location) ? 0 : FLAT_SHIPPING_RATE_ARS;
}
