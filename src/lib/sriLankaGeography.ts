export interface ProvinceMeta {
  name: string;
  code: string;
  capital: string;
  districts: string[];
  priorityRegion?: boolean;
}

export const SRI_LANKA_PROVINCES: ProvinceMeta[] = [
  {
    name: 'Western',
    code: 'WP',
    capital: 'Colombo',
    districts: ['Colombo', 'Gampaha', 'Kalutara'],
  },
  {
    name: 'Southern',
    code: 'SP',
    capital: 'Galle',
    districts: ['Galle', 'Matara', 'Hambantota'],
    priorityRegion: true,
  },
  {
    name: 'Central',
    code: 'CP',
    capital: 'Kandy',
    districts: ['Kandy', 'Matale', 'Nuwara Eliya'],
  },
  {
    name: 'Northern',
    code: 'NP',
    capital: 'Jaffna',
    districts: ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya'],
  },
  {
    name: 'Eastern',
    code: 'EP',
    capital: 'Trincomalee',
    districts: ['Ampara', 'Batticaloa', 'Trincomalee'],
  },
  {
    name: 'North Western',
    code: 'NWP',
    capital: 'Kurunegala',
    districts: ['Kurunegala', 'Puttalam'],
  },
  {
    name: 'North Central',
    code: 'NCP',
    capital: 'Anuradhapura',
    districts: ['Anuradhapura', 'Polonnaruwa'],
  },
  {
    name: 'Uva',
    code: 'UP',
    capital: 'Badulla',
    districts: ['Badulla', 'Monaragala'],
  },
  {
    name: 'Sabaragamuwa',
    code: 'SG',
    capital: 'Ratnapura',
    districts: ['Ratnapura', 'Kegalle'],
  },
];

export const ALL_PROVINCE_NAMES: string[] = SRI_LANKA_PROVINCES.map((p) => p.name);

export const ALL_DISTRICT_NAMES: string[] = SRI_LANKA_PROVINCES.flatMap((p) => p.districts);

export const DISTRICT_TO_PROVINCE: Record<string, string> = Object.fromEntries(
  SRI_LANKA_PROVINCES.flatMap((p) => p.districts.map((d) => [d, p.name])),
);

export const PROVINCE_TO_DISTRICTS: Record<string, string[]> = Object.fromEntries(
  SRI_LANKA_PROVINCES.map((p) => [p.name, p.districts]),
);

const TOWN_AND_LOCAL_HINTS: { pattern: RegExp; district: string }[] = [
  // Southern Province (Priority)
  { pattern: /\b(karapitiya|labuduwa|ambalangoda|hikkaduwa|elpitiya|baddegama|habaraduwa|mahamodara|koggala|akmeemana|imaduwa|balapitiya|ahangama|hapugala)\b/i, district: 'Galle' },
  { pattern: /\b(weligama|akuressa|hakmana|dickwella|dikwella|kamburupitiya|deniyaya|devinuwara|wellamadama|mapalana|thihagoda|malimbada|kirinda puhulwella|mulatiyana)\b/i, district: 'Matara' },
  { pattern: /\b(tangalle|tissamaharama|mattala|beliatta|ambalantota|walasmulla|weeraketiya|sooriyawewa|suriyawera|lunugamwehera|debarawewa|bundala|kataragama|weerawila|okewela|kattuwa)\b/i, district: 'Hambantota' },
  // Western Province
  { pattern: /\b(battaramulla|sethsiripaya|dehiwala|mount lavinia|maharagama|nugegoda|pelawatte|pelawatta|moratuwa|kotte|sri jayewardenepura|nawala|rajagiriya|kaduwela|malabe|homagama|kesbewa|kolonnawa|padukka|avissawella|seethawaka|borella|maradana|pita kotte|narahenpita|wellampitiya|angoda|mulleriyawa|ratmalana|piliyandala|bambalapitiya|kollupitiya|fort|pettah|kirulapone|wellawatte|thalawathugoda|kotikawatta|athurugiriya)\b/i, district: 'Colombo' },
  { pattern: /\b(katunayake|bandaranaike|negombo|kelaniya|kadawatha|wattala|ja-ela|jaela|minuwangoda|gampaha|veyangoda|mirigama|divulapitiya|attanagalla|biyagama|kiribathgoda|sapugaskanda|mahara|muthurajawela|ragama|seeduwa|peliyagoda|nittambuwa)\b/i, district: 'Gampaha' },
  { pattern: /\b(panadura|horana|beruwala|aluthgama|kalutara|mathugama|matugama|ingiriya|bandaragama|bulathsinhala|agalawatta|wadduwa|dodangoda|palindanuwara|madurawela)\b/i, district: 'Kalutara' },
  // Central Province
  { pattern: /\b(peradeniya|gampola|katugastota|kundasale|nawalapitiya|teldeniya|wattegama|akuran|kadugannawa|digana|harispattuwa|yatinuwara|udunuwara|pilimathalawa|pujapitiya|medadumbara|panwila)\b/i, district: 'Kandy' },
  { pattern: /\b(dambulla|sigiriya|galewela|ukuwela|rattota|naula|pallepola|wilgamuwa|yatalawatta|laggala)\b/i, district: 'Matale' },
  { pattern: /\b(hatton|talawakelle|maskeliya|ginigathhena|hanguranketha|walapane|kotmale|kothmale|ragala|nanu oya|dikoya|bogawantalawa)\b/i, district: 'Nuwara Eliya' },
  // Northern Province
  { pattern: /\b(jaffna|point pedro|chavakachcheri|nallur|kankesanthurai|kankasanthurai|velanai|karainagar|chankanai|kopay|tellippalai|vaddukoddai|uduvil|thalaiyadi|palaly|kayts)\b/i, district: 'Jaffna' },
  { pattern: /\b(kilinochchi|paranthan|poonakary|karachchi|kandavalai|pachchilaipalli)\b/i, district: 'Kilinochchi' },
  { pattern: /\b(mannar|talaimannar|pesalai|madhu|nanaddan|musali|manthai west)\b/i, district: 'Mannar' },
  { pattern: /\b(mullaitivu|mullaithivu|oddusuddan|puthukudiyiruppu|thunukkai|welioya|maritimepattu)\b/i, district: 'Mullaitivu' },
  { pattern: /\b(vavuniya|cheddukulam|chedikulam|nedunkerni|omanthai|puliyankulam)\b/i, district: 'Vavuniya' },
  // Eastern Province
  { pattern: /\b(kalmunai|akkaraipattu|sammanthurai|sainthamaruthu|pottuvil|uhana|dehiattakandiya|maha oya|ampara|damana|lahugala|padiyathalawa|nintavur|addalaichenai|alalayadivembu|thirukkovil)\b/i, district: 'Ampara' },
  { pattern: /\b(eravur|kattankudy|valachenai|valaichchenai|kaluwanchikudy|chenkalady|oddhamavadi|batticaloa|koralai pattu|paddippalai|vakarai|manmunai)\b/i, district: 'Batticaloa' },
  { pattern: /\b(trinco|trincomalee|kinniya|kantale|kanthale|muthur|mutur|kuchchaveli|seruwila|gomarankadawala|morawewa|padavi sri pura|thampalakamam)\b/i, district: 'Trincomalee' },
  // North Western Province
  { pattern: /\b(kuliyapitiya|pannala|bingiriya|warakapola|polgahawela|mawathagama|narammala|alawwa|nikaweratiya|wariyapola|galgamuwa|mahawa|maho|ibbagamuwa|panduwasnuwara|heta|kobeigane|giribawa|kurunegala)\b/i, district: 'Kurunegala' },
  { pattern: /\b(chilaw|puttalam|wennappuwa|dankotuwa|nattandiya|marawila|anamaduwa|arachchikattuwa|karuwalagaswewa|kalpitiya|mundel|pallama|vanathavilluwa|madampe)\b/i, district: 'Puttalam' },
  // North Central Province
  { pattern: /\b(anuradhapura|mihintale|kekirawa|medawachchiya|tambuttegama|thabuththegama|eppawala|galnewa|horowpathana|kahatagasdigiliya|padaviya|rambewa|thirappane|talawa|kebithigollewa|nochchiyagama)\b/i, district: 'Anuradhapura' },
  { pattern: /\b(polonnaruwa|kaduruwela|hingurakgoda|medirigiriya|dimbulagala|lankapura|thamankaduwa|welikanda|bakamuna|aralaganwila|minneriya|giritale)\b/i, district: 'Polonnaruwa' },
  // Uva Province
  { pattern: /\b(badulla|bandarawela|haputale|diyatalawa|welimada|mahiyanganaya|passara|ella|hali-ela|hali ela|lunugala|meegahakivula|kandaketiya|soranathota|uva paranagama)\b/i, district: 'Badulla' },
  { pattern: /\b(monaragala|moneragala|wellawaya|buttala|bibile|kataragama|sevanagala|sella kataragama|medagama|badalkumbura|sityambalanduwa|siyambalanduwa|madulla|thanamalwila)\b/i, district: 'Monaragala' },
  // Sabaragamuwa Province
  { pattern: /\b(ratnapura|rathnapura|balangoda|embilipitiya|pelmadulla|pelmadulle|kahawatta|kuruwita|eheliyagoda|godakawela|kalawana|nivithigala|rakwana|kolonna|imbule|ayagama|opanayaka|weli gepola)\b/i, district: 'Ratnapura' },
  { pattern: /\b(kegalle|mawanella|warakapola|rambukkana|ruwanwella|yatiyanthota|dehiowita|deraniyagala|galigamuwa|aranayake|bulathkohupitiya)\b/i, district: 'Kegalle' },
];

const SINHALA_TAMIL_DISTRICT_HINTS: { pattern: RegExp; district: string }[] = [
  { pattern: /ගාල්ල|காலி/, district: 'Galle' },
  { pattern: /මාතර|மாத்தறை/, district: 'Matara' },
  { pattern: /හම්බන්තොට|அம்பாந்தோட்டை/, district: 'Hambantota' },
  { pattern: /කොළඹ|கொழும்பு/, district: 'Colombo' },
  { pattern: /ගම්පහ|கம்பஹா/, district: 'Gampaha' },
  { pattern: /කළුතර|களுத்துறை/, district: 'Kalutara' },
  { pattern: /මහනුවර|கண்டி/, district: 'Kandy' },
  { pattern: /මාතලේ|மாத்தளை/, district: 'Matale' },
  { pattern: /නුවරඑළිය|நுவரெலியா/, district: 'Nuwara Eliya' },
  { pattern: /යාපනය|யாழ்ப்பாணம்/, district: 'Jaffna' },
  { pattern: /කිලිනොච්චි|கிளிநொச்சி/, district: 'Kilinochchi' },
  { pattern: /මන්නාරම|மன்னார்/, district: 'Mannar' },
  { pattern: /මුලතිව්|முல்லைத்தீவு/, district: 'Mullaitivu' },
  { pattern: /වවුනියාව|வவுனியா/, district: 'Vavuniya' },
  { pattern: /අම්පාර|அம்பாறை/, district: 'Ampara' },
  { pattern: /මඩකලපුව|மட்டக்களப்பு/, district: 'Batticaloa' },
  { pattern: /ත්‍රිකුණාමලය|திருகோணமலை/, district: 'Trincomalee' },
  { pattern: /කුරුණෑගල|குருநாகல்/, district: 'Kurunegala' },
  { pattern: /පුත්තලම|புத்தளம்/, district: 'Puttalam' },
  { pattern: /අනුරාධපුර|அனுராதபுரம்/, district: 'Anuradhapura' },
  { pattern: /පොළොන්නරුව|பொலன்னறுவை/, district: 'Polonnaruwa' },
  { pattern: /බදුල්ල|பதுளை/, district: 'Badulla' },
  { pattern: /මොණරාගල|මොනරාගල|மொணராகலை/, district: 'Monaragala' },
  { pattern: /රත්නපුර|இரத்தினபுரி/, district: 'Ratnapura' },
  { pattern: /කෑගල්ල|கேகாலை/, district: 'Kegalle' },
];

const PROVINCE_NAME_HINTS: { pattern: RegExp; province: string }[] = [
  { pattern: /\bsouthern\s+provinc/i, province: 'Southern' },
  { pattern: /\bwestern\s+provinc/i, province: 'Western' },
  { pattern: /\bcentral\s+provinc/i, province: 'Central' },
  { pattern: /\bnorthern\s+provinc/i, province: 'Northern' },
  { pattern: /\beastern\s+provinc/i, province: 'Eastern' },
  { pattern: /\bnorth\s*[- ]?western\s+provinc|\bwayamba\b/i, province: 'North Western' },
  { pattern: /\bnorth\s*[- ]?central\s+provinc|\brajarata\b/i, province: 'North Central' },
  { pattern: /\buva\s+provinc/i, province: 'Uva' },
  { pattern: /\bsabaragamuwa\s+provinc/i, province: 'Sabaragamuwa' },
];

export function detectDistrictFromText(text: string): string | null {
  if (!text) return null;
  for (const district of ALL_DISTRICT_NAMES) {
    const regex = new RegExp(`\\b${district.replace(/\s+/g, '\\s+')}\\b`, 'i');
    if (regex.test(text)) return district;
  }
  for (const hint of TOWN_AND_LOCAL_HINTS) {
    if (hint.pattern.test(text)) return hint.district;
  }
  for (const hint of SINHALA_TAMIL_DISTRICT_HINTS) {
    if (hint.pattern.test(text)) return hint.district;
  }
  return null;
}

export function detectProvinceFromText(text: string): string | null {
  if (!text) return null;
  for (const hint of PROVINCE_NAME_HINTS) {
    if (hint.pattern.test(text)) return hint.province;
  }
  const district = detectDistrictFromText(text);
  if (district) return DISTRICT_TO_PROVINCE[district] ?? null;
  return null;
}

export function inferProvinceAndDistrict(
  text: string,
  fallbackProvince: string | null = null,
  fallbackDistrict: string | null = null,
): { province: string | null; district: string | null } {
  const detectedDistrict = detectDistrictFromText(text);
  if (detectedDistrict) {
    return {
      province: DISTRICT_TO_PROVINCE[detectedDistrict] ?? fallbackProvince,
      district: detectedDistrict,
    };
  }
  const detectedProvince = detectProvinceFromText(text);
  if (detectedProvince) {
    return {
      province: detectedProvince,
      district: fallbackDistrict && DISTRICT_TO_PROVINCE[fallbackDistrict] === detectedProvince ? fallbackDistrict : null,
    };
  }
  if (fallbackDistrict && DISTRICT_TO_PROVINCE[fallbackDistrict]) {
    return {
      province: DISTRICT_TO_PROVINCE[fallbackDistrict],
      district: fallbackDistrict,
    };
  }
  return {
    province: fallbackProvince,
    district: fallbackDistrict,
  };
}

/**
 * Separates institutional headquarters (e.g., Colombo ministry) from the
 * actual project/delivery district found in tender title/description.
 */
export function extractProjectVsOfficeLocation(params: {
  title: string;
  description: string;
  procuringEntity: string;
  sourceProvince?: string | null;
  sourceDistrict?: string | null;
}): {
  province: string | null;
  district: string | null;
  projectLocation: string | null;
  officeLocation: string | null;
} {
  const projectText = `${params.title} ${params.description.slice(0, 1400)}`;
  const projectDistrict = detectDistrictFromText(projectText);
  const projectProvince = projectDistrict
    ? DISTRICT_TO_PROVINCE[projectDistrict] ?? null
    : detectProvinceFromText(projectText);

  const entityDistrict = detectDistrictFromText(params.procuringEntity);
  const officeDistrict = entityDistrict || params.sourceDistrict || null;
  const officeProvince =
    (officeDistrict ? DISTRICT_TO_PROVINCE[officeDistrict] : null) ||
    params.sourceProvince ||
    null;

  const isIslandwide = /\b(all island|island[- ]?wide|nationwide|across sri lanka|all districts|all provinces)\b/i.test(
    projectText,
  );

  if (isIslandwide) {
    return {
      province: 'National / All Island',
      district: null,
      projectLocation: 'All Island, Sri Lanka',
      officeLocation: officeDistrict
        ? `${officeDistrict}, ${officeProvince ?? 'Sri Lanka'}`
        : officeProvince && officeProvince !== 'National / All Island'
          ? `${officeProvince} Province`
          : null,
    };
  }

  const resolvedDistrict = projectDistrict ?? (officeDistrict && params.sourceDistrict !== 'All Island' ? officeDistrict : null);
  const resolvedProvince =
    projectProvince ??
    (resolvedDistrict ? DISTRICT_TO_PROVINCE[resolvedDistrict] : null) ??
    officeProvince ??
    null;

  return {
    province: resolvedProvince,
    district: resolvedDistrict,
    projectLocation: projectDistrict
      ? `${projectDistrict}, ${DISTRICT_TO_PROVINCE[projectDistrict] ?? 'Sri Lanka'}`
      : projectProvince
        ? `${projectProvince} Province`
        : null,
    officeLocation: officeDistrict
      ? `${officeDistrict}, ${DISTRICT_TO_PROVINCE[officeDistrict] ?? 'Sri Lanka'}`
      : officeProvince && officeProvince !== 'National / All Island'
        ? `${officeProvince} Province`
        : null,
  };
}

export function isValidProvinceName(name: string | null | undefined): boolean {
  if (!name) return false;
  return name === 'National / All Island' || ALL_PROVINCE_NAMES.includes(name);
}

export function isValidDistrictName(name: string | null | undefined): boolean {
  if (!name) return false;
  return ALL_DISTRICT_NAMES.includes(name);
}
