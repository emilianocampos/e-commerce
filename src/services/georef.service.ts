export interface GeoRefProvincia {
  id: string;
  nombre: string;
}

export interface GeoRefLocalidad {
  id: string;
  nombre: string;
  municipio?: { id: string; nombre: string } | null;
}

const UBIREF_ERROR_MSG = 'Servicio de UbiRef no disponible, intente de nuevo';

// Lista oficial de las 24 jurisdicciones de Argentina como respaldo inmediato si la API demora o cae
const FALLBACK_PROVINCIAS: GeoRefProvincia[] = [
  { id: '06', nombre: 'Buenos Aires' },
  { id: '10', nombre: 'Catamarca' },
  { id: '22', nombre: 'Chaco' },
  { id: '26', nombre: 'Chubut' },
  { id: '02', nombre: 'Ciudad Autónoma de Buenos Aires' },
  { id: '14', nombre: 'Córdoba' },
  { id: '18', nombre: 'Corrientes' },
  { id: '30', nombre: 'Entre Ríos' },
  { id: '34', nombre: 'Formosa' },
  { id: '38', nombre: 'Jujuy' },
  { id: '42', nombre: 'La Pampa' },
  { id: '46', nombre: 'La Rioja' },
  { id: '50', nombre: 'Mendoza' },
  { id: '54', nombre: 'Misiones' },
  { id: '58', nombre: 'Neuquén' },
  { id: '62', nombre: 'Río Negro' },
  { id: '66', nombre: 'Salta' },
  { id: '70', nombre: 'San Juan' },
  { id: '74', nombre: 'San Luis' },
  { id: '78', nombre: 'Santa Cruz' },
  { id: '82', nombre: 'Santa Fe' },
  { id: '86', nombre: 'Santiago del Estero' },
  { id: '94', nombre: 'Tierra del Fuego, Antártida e Islas del Atlántico Sur' },
  { id: '90', nombre: 'Tucumán' },
];

// Memory caching to prevent redundant requests
let cacheProvincias: GeoRefProvincia[] | null = null;
const cacheLocalidades = new Map<string, GeoRefLocalidad[]>();
const cacheCP = new Map<string, string | null>();

// Dictionary of postal codes for common Argentine cities & localities
const KNOWN_POSTAL_CODES: Record<string, string> = {
  "trelew": "9100",
  "rawson": "9103",
  "puerto madryn": "9120",
  "gaiman": "9105",
  "dolavon": "9107",
  "esquel": "9200",
  "trevelin": "9203",
  "comodoro rivadavia": "9000",
  "rada tilly": "9001",
  "el hoyo": "9211",
  "lago puelo": "9211",
  "el maiten": "9213",
  "ciudad autonoma de buenos aires": "1000",
  "caba": "1000",
  "cordoba": "5000",
  "rosario": "2000",
  "mendoza": "5500",
  "san miguel de tucuman": "4000",
  "la plata": "1900",
  "mar del plata": "7600",
  "salta": "4400",
  "santa fe": "3000",
  "neuquen": "8300",
  "san carlos de bariloche": "8400",
  "bahia blanca": "8000",
  "resistencia": "3500",
  "posadas": "3300",
  "san salvador de jujuy": "4600",
  "parana": "3100",
  "formosa": "3600",
  "san fernando del valle de catamarca": "4700",
  "san luis": "5700",
  "la rioja": "5300",
  "rio gallegos": "9400",
  "ushuaia": "9410",
};

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export class GeoRefService {
  private static BASE_URL = 'https://apis.datos.gob.ar/georef/api';

  /**
   * Obtiene todas las provincias de Argentina ordenadas alfabéticamente.
   * Si la API externa demora más de 6s o falla, usa la lista oficial de respaldo para no bloquear al usuario.
   */
  static async getProvincias(): Promise<GeoRefProvincia[]> {
    if (cacheProvincias && cacheProvincias.length > 0) {
      return cacheProvincias;
    }

    try {
      const res = await fetchWithTimeout(`${this.BASE_URL}/provincias?campos=id,nombre&max=100`, 6000);
      if (!res.ok) throw new Error(UBIREF_ERROR_MSG);

      const data = await res.json();
      const provs: GeoRefProvincia[] = (data.provincias || [])
        .map((p: any) => ({ id: p.id, nombre: p.nombre }))
        .sort((a: GeoRefProvincia, b: GeoRefProvincia) => a.nombre.localeCompare(b.nombre));

      if (provs.length > 0) {
        cacheProvincias = provs;
        return provs;
      }
      return FALLBACK_PROVINCIAS;
    } catch (error) {
      console.warn('GeoRefService.getProvincias fallback activado:', error);
      cacheProvincias = FALLBACK_PROVINCIAS;
      return FALLBACK_PROVINCIAS;
    }
  }

  /**
   * Obtiene las localidades asociadas a una provincia (con reintento automático y timeout).
   */
  static async getLocalidades(provinciaNombre: string): Promise<GeoRefLocalidad[]> {
    if (!provinciaNombre || !provinciaNombre.trim()) return [];

    const cacheKey = provinciaNombre.trim().toLowerCase();
    if (cacheLocalidades.has(cacheKey)) {
      return cacheLocalidades.get(cacheKey)!;
    }

    const param = encodeURIComponent(provinciaNombre.trim());
    const url = `${this.BASE_URL}/localidades?provincia=${param}&campos=id,nombre,municipio&max=1000`;

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetchWithTimeout(url, 10000);
        if (!res.ok) throw new Error(UBIREF_ERROR_MSG);

        const data = await res.json();
        const rawList: any[] = data.localidades || [];

        const uniqueMap = new Map<string, GeoRefLocalidad>();
        rawList.forEach((loc) => {
          if (loc.nombre && !uniqueMap.has(loc.nombre)) {
            uniqueMap.set(loc.nombre, {
              id: loc.id,
              nombre: loc.nombre,
              municipio: loc.municipio,
            });
          }
        });

        const list = Array.from(uniqueMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
        cacheLocalidades.set(cacheKey, list);
        return list;
      } catch (error) {
        lastError = error;
      }
    }

    console.error('GeoRefService.getLocalidades error:', lastError);
    throw new Error(UBIREF_ERROR_MSG);
  }

  /**
   * Obtiene o autocompleta el Código Postal correspondiente a la localidad.
   */
  static async getCodigoPostal(provincia: string, localidad: string): Promise<string | null> {
    if (!provincia || !localidad) return null;

    const cacheKey = `${provincia.trim().toLowerCase()}-${localidad.trim().toLowerCase()}`;
    if (cacheCP.has(cacheKey)) {
      return cacheCP.get(cacheKey)!;
    }

    const locClean = localidad
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    if (KNOWN_POSTAL_CODES[locClean]) {
      const cp = KNOWN_POSTAL_CODES[locClean];
      cacheCP.set(cacheKey, cp);
      return cp;
    }

    for (const [key, cp] of Object.entries(KNOWN_POSTAL_CODES)) {
      if (locClean.includes(key) || key.includes(locClean)) {
        cacheCP.set(cacheKey, cp);
        return cp;
      }
    }

    cacheCP.set(cacheKey, null);
    return null;
  }
}
