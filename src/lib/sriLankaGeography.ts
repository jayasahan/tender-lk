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

/**
 * Approximate district town/aggregate centers (WGS84, NOT exact project/delivery locations).
 * Strictly for district choropleth labeling, zoom anchoring, and approximate straight-line distance estimates.
 */
export const DISTRICT_AGGREGATE_CENTERS: Record<string, { lat: number; lng: number }> = {
  Colombo: { lat: 6.9271, lng: 79.8612 },
  Gampaha: { lat: 7.0873, lng: 80.0144 },
  Kalutara: { lat: 6.5854, lng: 79.9607 },
  Galle: { lat: 6.0535, lng: 80.221 },
  Matara: { lat: 5.9549, lng: 80.555 },
  Hambantota: { lat: 6.1241, lng: 81.1185 },
  Kandy: { lat: 7.2906, lng: 80.6337 },
  Matale: { lat: 7.4675, lng: 80.6234 },
  'Nuwara Eliya': { lat: 6.9497, lng: 80.7891 },
  Jaffna: { lat: 9.6615, lng: 80.0255 },
  Kilinochchi: { lat: 9.3803, lng: 80.377 },
  Mannar: { lat: 8.981, lng: 79.9044 },
  Mullaitivu: { lat: 9.2671, lng: 80.8142 },
  Vavuniya: { lat: 8.7542, lng: 80.4982 },
  Ampara: { lat: 7.2975, lng: 81.682 },
  Batticaloa: { lat: 7.731, lng: 81.6747 },
  Trincomalee: { lat: 8.5874, lng: 81.2152 },
  Kurunegala: { lat: 7.4863, lng: 80.3623 },
  Puttalam: { lat: 8.0362, lng: 79.8283 },
  Anuradhapura: { lat: 8.3114, lng: 80.4037 },
  Polonnaruwa: { lat: 7.9403, lng: 81.0188 },
  Badulla: { lat: 6.9934, lng: 81.055 },
  Monaragala: { lat: 6.8728, lng: 81.3507 },
  Ratnapura: { lat: 6.6828, lng: 80.3992 },
  Kegalle: { lat: 7.2513, lng: 80.3464 },
};

const TOWN_AND_LOCAL_HINTS: { pattern: RegExp; district: string }[] = [
  // Southern Province (Priority)
  { pattern: /\b(karapitiya|labuduwa|ambalangoda|hikkaduwa|elpitiya|baddegama|habaraduwa|mahamodara|koggala|akmeemana|imaduwa|balapitiya|ahangama|hapugala|bope[- ]?poddala|nagoda|niyagama|thawalama|yakkalamulla|bentota|welivitiya|divithura|gonapinuwala)\b/i, district: 'Galle' },
  { pattern: /\b(weligama|akuressa|hakmana|dickwella|dikwella|kamburupitiya|deniyaya|devinuwara|wellamadama|mapalana|thihagoda|malimbada|kirinda\s+puhulwella|mulatiyana|pitabeddara|athuraliya|pasgoda|kotapola|matara\s+four\s+gravets)\b/i, district: 'Matara' },
  { pattern: /\b(tangalle|tissamaharama|mattala|beliatta|ambalantota|walasmulla|weeraketiya|sooriyawewa|suriyawewa|lunugamwehera|debarawewa|bundala|weerawila|okewela|kattuwa|angulmaduwa|angulkolepelessa|kamburugamuwa|kirinda|rekawa|ranna|middeniya)\b/i, district: 'Hambantota' },
  // Western Province
  { pattern: /\b(battaramulla|sethsiripaya|dehiwala|mount\s+lavinia|maharagama|nugegoda|pelawatte|pelawatta|moratuwa|kotte|sri\s+jayewardenepura|nawala|rajagiriya|kaduwela|malabe|homagama|kesbewa|kolonnawa|padukka|avissawella|seethawaka|borella|maradana|pita\s+kotte|narahenpita|wellampitiya|angoda|mulleriyawa|ratmalana|piliyandala|bambalapitiya|kollupitiya|colombo\s+fort|pettah|kirulapone|wellawatte|thalawathugoda|kotikawatta|athurugiriya|meegoda|godagama|mattegod|hannwella|hanwella|thimbirigasyaya|grandpass|mattakkuliya|mutwal|modara|slave\s+island|havelock\s+town|cinnamon\s+gardens|dematagoda|welisara)\b/i, district: 'Colombo' },
  { pattern: /\b(katunayake|bandaranaike\s+international|negombo|kelaniya|kadawatha|wattala|ja[- ]?ela|minuwangoda|gampaha|veyangoda|mirigama|divulapitiya|attanagalla|biyagama|kiribathgoda|sapugaskanda|mahara|muthurajawela|ragama|seeduwa|peliyagoda|nittambuwa|katana|dompe|yakkala|ganemulla|kandana|dickowita|delgoda|uggalboda|weliweriya)\b/i, district: 'Gampaha' },
  { pattern: /\b(panadura|horana|beruwala|aluthgama|kalutara|mathugama|matugama|ingiriya|bandaragama|bulathsinhala|agalawatta|wadduwa|dodangoda|palindanuwara|madurawela|millaniya|walallavita|payagala|maggona|darga\s+town|moragalla|nebuchad|dartonfield|agelawatte)\b/i, district: 'Kalutara' },
  // Central Province
  { pattern: /\b(peradeniya|gampola|katugastota|kundasale|nawalapitiya|teldeniya|wattegama|akurana|kadugannawa|digana|harispattuwa|yatinuwara|udunuwara|pilimathalawa|pujapitiya|medadumbara|panwila|gannoruwa|gelioya|doluwa|thumpane|hatharaliyadda|pussellawa|udapalatha|mini-?pe|ududumbara|gangawata\s+korale|delthota|pathahewaheta|pathadumbara)\b/i, district: 'Kandy' },
  { pattern: /\b(dambulla|sigiriya|galewela|ukuwela|rattota|naula|pallepola|wilgamuwa|yatalawatta|laggala|pallegama|ambanganga|matale)\b/i, district: 'Matale' },
  { pattern: /\b(hatton|talawakelle|thalawakelle|maskeliya|ginigathhena|hanguranketha|walapane|kotmale|kothmale|ragala|nanu\s+oya|dikoya|bogawantalawa|nuwara\s+eliya|ambewela|watawala|nortons?\s+bridge|laxapana|lindula|agarapathana|pattipola|rikillagaskada)\b/i, district: 'Nuwara Eliya' },
  // Northern Province
  { pattern: /\b(jaffna|point\s+pedro|chavakachcheri|nallur|kankesanthurai|kankasanthurai|velanai|karainagar|chankanai|kopay|tellippalai|vaddukoddai|uduvil|thalaiyadi|palaly|kayts|delft|neduntivu|karaveddy|maruthankerny|thenmaradchy|valikamam|vadamaradchy|sandilipay)\b/i, district: 'Jaffna' },
  { pattern: /\b(kilinochchi|paranthan|poonakary|karachchi|kandavalai|pachchilaipalli|pallai|elephant\s+pass|iranamadu)\b/i, district: 'Kilinochchi' },
  { pattern: /\b(mannar|talaimannar|pesalai|madhu|nanaddan|musali|manthai\s+west|adampan|murunkan|silavathurai)\b/i, district: 'Mannar' },
  { pattern: /\b(mullaitivu|mullaithivu|oddusuddan|puthukudiyiruppu|thunukkai|welioya|maritimepattu|manthai\s+east|pandiyankulam|nayaru|kokkilai|mulliyawalai|alampil)\b/i, district: 'Mullaitivu' },
  { pattern: /\b(vavuniya|cheddukulam|chedikulam|nedunkerni|omanthai|puliyankulam|venkalacheddikulam|mamaduwa|poovarasankulam)\b/i, district: 'Vavuniya' },
  // Eastern Province
  { pattern: /\b(kalmunai|akkaraipattu|sammanthurai|sainthamaruthu|pottuvil|uhana|dehiattakandiya|maha\s+oya|ampara|damana|lahugala|padiyathalawa|nintavur|addalaichenai|alayadivembu|thirukkovil|karaitivu|navithanveli|oluvil|inginiyagala|panama|eragama)\b/i, district: 'Ampara' },
  { pattern: /\b(eravur|kattankudy|valachenai|valaichchenai|kaluwanchikudy|chenkalady|oddamavadi|oddhamavadi|batticaloa|koralai\s+pattu|paddippalai|vakarai|manmunai|vantharumoolai|kokkadichcholai|arippu|kalkudah|pasikudah|porativu\s+pattu)\b/i, district: 'Batticaloa' },
  { pattern: /\b(trinco|trincomalee|kinniya|kantale|kanthale|muthur|mutur|kuchchaveli|seruwila|gomarankadawala|morawewa|padavi\s+sri\s+pura|thampalakamam|thambalagamuwa|pulmoddai|nilaveli|china\s+bay|verugal)\b/i, district: 'Trincomalee' },
  // North Western Province
  { pattern: /\b(kuliyapitiya|pannala|bingiriya|polgahawela|mawathagama|narammala|alawwa|nikaweratiya|wariyapola|galgamuwa|mahawa|maho|ibbagamuwa|panduwasnuwara|kobeigane|giribawa|kurunegala|ridigama|polpithigama|ekamuthugama|rasnayakapura|uubawa|bamunakotuwa|mallawapitiya|weerambugedara|katuwana|dambadeniya|mirihella|giriulla|hettipola)\b/i, district: 'Kurunegala' },
  { pattern: /\b(chilaw|puttalam|wennappuwa|dankotuwa|nattandiya|marawila|anamaduwa|arachchikattuwa|karuwalagaswewa|kalpitiya|mundel|pallama|vanathavilluwa|madampe|nawagaththegama|mahakumbukkadawala|kottukachchiya|norochcholai|eluvankulam)\b/i, district: 'Puttalam' },
  // North Central Province
  { pattern: /\b(anuradhapura|mihintale|kekirawa|medawachchiya|tambuttegama|thabuththegama|eppawala|galnewa|horowpathana|kahatagasdigiliya|padaviya|rambewa|thirappane|talawa|thalawa|kebithigollewa|nochchiyagama|rajanganaya|ipalogama|palagala|galenbindunuwewa|nachchaduwa|wilpattu|habarana|maradankadawala)\b/i, district: 'Anuradhapura' },
  { pattern: /\b(polonnaruwa|kaduruwela|hingurakgoda|medirigiriya|dimbulagala|lankapura|thamankaduwa|welikanda|bakamuna|aralaganwila|minneriya|giritale|elahera|manampitiya|kalahagala|jayanthipura|sevagama|new\s+town\s+polonnaruwa)\b/i, district: 'Polonnaruwa' },
  // Uva Province
  { pattern: /\b(badulla|bandarawela|haputale|diyatalawa|welimada|mahiyanganaya|passara|hali[- ]?ela|lunugala|meegahakivula|kandaketiya|soranathota|uva\s+paranagama|ridimaliyadda|haldummulla|beragala|demodara|namunukula|kirioruwa|ella\s+(?:town|road|ds|pradeshiya|division))\b/i, district: 'Badulla' },
  { pattern: /\b(monaragala|moneragala|wellawaya|buttala|bibile|kataragama|sevanagala|sella\s+kataragama|medagama|badalkumbura|siyambalanduwa|madulla|thanamalwila|pelwatte|dambagalla|okkampitiya|ethiiliwewa|ethiliwewa)\b/i, district: 'Monaragala' },
  // Sabaragamuwa Province
  { pattern: /\b(ratnapura|rathnapura|balangoda|embilipitiya|pelmadulla|pelmadulle|kahawatta|kuruwita|eheliyagoda|godakawela|kalawana|nivithigala|rakwana|kolonna|imbulpe|ayagama|opanayaka|weligepola|elapatha|kiriella|pallebedda|udawalawe|nonagama)\b/i, district: 'Ratnapura' },
  { pattern: /\b(kegalle|mawanella|warakapola|rambukkana|ruwanwella|yatiyanthota|yatiyantota|dehiowita|deraniyagala|galigamuwa|aranayake|aranayaka|bulathkohupitiya|kitulgala|kithulgala|karawanella|hemmathagama|pinnewala|pinnawala)\b/i, district: 'Kegalle' },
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
  { pattern: /\bsouthern\s+provinc|\bdakunu\s+palatha\b|දකුණු\s+පළාත/i, province: 'Southern' },
  { pattern: /\bwestern\s+provinc|\bbasnahira\s+palatha\b|බස්නාහිර\s+පළාත/i, province: 'Western' },
  { pattern: /\bcentral\s+provinc|\bmadhyama\s+palatha\b|මධ්‍යම\s+පළාත/i, province: 'Central' },
  { pattern: /\bnorthern\s+provinc|\buthuru\s+palatha\b|උතුරු\s+පළාත/i, province: 'Northern' },
  { pattern: /\beastern\s+provinc|\bnagenahira\s+palatha\b|නැගෙනහිර\s+පළාත/i, province: 'Eastern' },
  { pattern: /\bnorth\s*[- ]?western\s+provinc|\bwayamba\b|වයඹ\s+පළාත/i, province: 'North Western' },
  { pattern: /\bnorth\s*[- ]?central\s+provinc|\brajarata\b|උතුරු\s+මැද\s+පළාත/i, province: 'North Central' },
  { pattern: /\buva\s+provinc|ඌව\s+පළාත/i, province: 'Uva' },
  { pattern: /\bsabaragamuwa\s+provinc|සබරගමුව\s+පළාත/i, province: 'Sabaragamuwa' },
];

/**
 * Great-circle (straight-line) distance in kilometers using the Haversine formula.
 * Strictly an approximate geographic distance — NOT road travel distance.
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371.0088;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function detectAllDistrictsFromText(text: string): {
  districts: string[];
  evidence: string[];
  matchKind: 'district-name' | 'locality' | 'script' | 'none';
} {
  if (!text) return { districts: [], evidence: [], matchKind: 'none' };
  const found = new Set<string>();
  const evidence: string[] = [];
  let hasDistrictName = false;
  let hasLocality = false;
  let hasScript = false;

  for (const district of ALL_DISTRICT_NAMES) {
    const regex = new RegExp(`\\b${district.replace(/\s+/g, '\\s+')}\\b`, 'i');
    const m = text.match(regex);
    if (m) {
      found.add(district);
      hasDistrictName = true;
      if (evidence.length < 4) evidence.push(`District name "${m[0]}"`);
    }
  }

  for (const hint of TOWN_AND_LOCAL_HINTS) {
    const m = text.match(hint.pattern);
    if (m) {
      if (!found.has(hint.district)) {
        found.add(hint.district);
        hasLocality = true;
        if (evidence.length < 4) evidence.push(`Locality "${m[0]}" -> ${hint.district}`);
      }
    }
  }

  for (const hint of SINHALA_TAMIL_DISTRICT_HINTS) {
    const m = text.match(hint.pattern);
    if (m) {
      if (!found.has(hint.district)) {
        found.add(hint.district);
        hasScript = true;
        if (evidence.length < 4) evidence.push(`Local script "${m[0]}" -> ${hint.district}`);
      }
    }
  }

  const matchKind = hasLocality
    ? 'locality'
    : hasDistrictName
      ? 'district-name'
      : hasScript
        ? 'script'
        : 'none';

  return {
    districts: Array.from(found),
    evidence,
    matchKind,
  };
}

export function detectDistrictFromText(text: string): string | null {
  return detectAllDistrictsFromText(text).districts[0] ?? null;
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
      district:
        fallbackDistrict && DISTRICT_TO_PROVINCE[fallbackDistrict] === detectedProvince
          ? fallbackDistrict
          : null,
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

export interface RichGeographyResult {
  province: string | null;
  district: string | null;
  districts: string[];
  locationScope: 'district' | 'multi-district' | 'province' | 'nationwide' | 'unknown';
  geoConfidence: 'verified-exact' | 'verified-locality' | 'verified-district' | 'inferred-district' | 'unknown';
  geoEvidence: string | null;
  projectLocation: string | null;
  deliveryLocation: string | null;
  submissionLocation: string | null;
  siteVisitLocation: string | null;
  officeLocation: string | null;
}

function extractClauseLocation(text: string, clauseRegex: RegExp): string | null {
  const match = text.match(clauseRegex);
  if (!match?.[1]) return null;
  const cleaned = match[1].replace(/\s+/g, ' ').replace(/[.,;:\s]+$/, '').trim();
  if (cleaned.length < 3 || cleaned.length > 120) return null;
  return cleaned;
}

function isLocalOrSiteSpecificEntity(entity: string): boolean {
  return /\b(municipal\s+council|urban\s+council|pradeshiya\s+sabha|hospital|university|college|school|divisional\s+secretariat|district\s+secretariat|provincial\s+council|irrigation\s+zone|institute|tea\s+research|rubber\s+research|port\s+of|airport)\b/i.test(
    entity,
  );
}

/**
 * Rich multi-signal geographic extractor that prevents wrongly assigning every
 * national-ministry tender to Colombo while capturing multi-district scopes,
 * delivery/submission/site-visit clauses, confidence, and evidence.
 */
export function extractRichGeography(params: {
  title: string;
  description: string;
  procuringEntity: string;
  sourceProvince?: string | null;
  sourceDistrict?: string | null;
}): RichGeographyResult {
  const combinedDesc = params.description.slice(0, 2600);
  const fullProjectText = `${params.title} ${combinedDesc}`;

  // Strip submission / "submit bids to ... Colombo" address clauses when looking for project site
  const projectTextNoSubmission = fullProjectText
    .replace(
      /(?:submit(?:ted|ting)?\s+(?:bids?|tenders?|proposals?)\s+to|bids?\s+(?:should|must|may)\s+be\s+(?:deposited|submitted|addressed)\s+(?:in|to|at)|tender\s+box\s+at)[^.\n]{0,160}/gi,
      ' ',
    )
    .replace(
      /(?:chairman|secretary),?\s*(?:ministry|department|standing\s+cabinet|procurement\s+committee)[^.\n]{0,140}(?:colombo\s*\d{0,2}|battaramulla|sethsiripaya)/gi,
      ' ',
    );

  const deliveryLocation = extractClauseLocation(
    fullProjectText,
    /(?:delivery\s+(?:to|at|location)|supply\s+(?:and\s+delivery\s+)?to|delivered\s+(?:to|at)|work\s+site\s*(?:is|at|:)|project\s+(?:site|location)\s*(?:is|at|:))\s+([^.\n;]{3,110})/i,
  );
  const submissionLocation = extractClauseLocation(
    fullProjectText,
    /(?:bids?\s+(?:must|should|shall|may)\s+be\s+(?:submitted|deposited|delivered)\s+(?:to|at|in)|tender\s+box\s+(?:placed|located)\s+at|submission\s+(?:address|location)\s*:\s*)\s*([^.\n;]{3,110})/i,
  );
  const siteVisitLocation = extractClauseLocation(
    fullProjectText,
    /(?:site\s+visit\s+(?:will\s+be\s+held\s+)?at|pre[- ]?bid\s+(?:meeting|conference)\s+(?:will\s+be\s+held\s+)?at)\s+([^.\n;]{3,110})/i,
  );

  // Detect explicit islandwide scope in project text
  const isIslandwide = /\b(all\s+island|island[- ]?wide|nationwide|across\s+sri\s+lanka|all\s+districts|all\s+provinces|entire\s+country)\b/i.test(
    `${params.title} ${combinedDesc.slice(0, 1400)}`,
  );

  // Entity HQ detection
  const entityHits = detectAllDistrictsFromText(params.procuringEntity);
  const regionalSourceDistrict =
    params.sourceDistrict && params.sourceDistrict !== 'All Island' && isValidDistrictName(params.sourceDistrict)
      ? params.sourceDistrict
      : null;
  const isRegionalSource =
    Boolean(params.sourceProvince) &&
    params.sourceProvince !== 'National / All Island' &&
    params.sourceProvince !== 'National';

  const officeDistrict = entityHits.districts[0] ?? regionalSourceDistrict ?? null;
  const officeProvince =
    (officeDistrict ? DISTRICT_TO_PROVINCE[officeDistrict] : null) ??
    (params.sourceProvince && params.sourceProvince !== 'National / All Island'
      ? params.sourceProvince
      : null);

  const officeLocation = officeDistrict
    ? `${officeDistrict}, ${officeProvince ?? 'Sri Lanka'}`
    : officeProvince
      ? `${officeProvince} Province`
      : null;

  // Priority 1: Delivery/project clause matches
  const deliveryHits = deliveryLocation ? detectAllDistrictsFromText(deliveryLocation) : null;
  const titleHits = detectAllDistrictsFromText(params.title);
  const bodyHits = detectAllDistrictsFromText(projectTextNoSubmission);

  if (isIslandwide && !titleHits.districts.length && (!deliveryHits || !deliveryHits.districts.length)) {
    return {
      province: 'National / All Island',
      district: null,
      districts: [],
      locationScope: 'nationwide',
      geoConfidence: 'verified-district',
      geoEvidence: 'Explicit island-wide / nationwide scope in notice text',
      projectLocation: 'All Island, Sri Lanka',
      deliveryLocation: deliveryLocation ?? 'All Island, Sri Lanka',
      submissionLocation,
      siteVisitLocation,
      officeLocation,
    };
  }

  // Merge verified project/title/delivery districts (prefer title & delivery over generic body mentions)
  const mergedDistricts = new Set<string>();
  const evidenceParts: string[] = [];
  let matchKind: 'locality' | 'district-name' | 'script' | 'none' = 'none';

  if (deliveryHits && deliveryHits.districts.length > 0) {
    deliveryHits.districts.forEach((d) => mergedDistricts.add(d));
    evidenceParts.push(...deliveryHits.evidence.map((e) => `Delivery clause: ${e}`));
    matchKind = deliveryHits.matchKind;
  }
  if (titleHits.districts.length > 0) {
    titleHits.districts.forEach((d) => mergedDistricts.add(d));
    evidenceParts.push(...titleHits.evidence.map((e) => `Title: ${e}`));
    if (matchKind === 'none') matchKind = titleHits.matchKind;
  }
  if (mergedDistricts.size === 0 && bodyHits.districts.length > 0) {
    bodyHits.districts.forEach((d) => mergedDistricts.add(d));
    evidenceParts.push(...bodyHits.evidence.map((e) => `Notice body: ${e}`));
    matchKind = bodyHits.matchKind;
  }

  // Priority 2: Specific regional/local procuring entities (NOT national ministries in Colombo!)
  if (
    mergedDistricts.size === 0 &&
    entityHits.districts.length > 0 &&
    (isRegionalSource || isLocalOrSiteSpecificEntity(params.procuringEntity))
  ) {
    entityHits.districts.forEach((d) => mergedDistricts.add(d));
    evidenceParts.push(...entityHits.evidence.map((e) => `Regional/local entity: ${e}`));
    return {
      province: DISTRICT_TO_PROVINCE[entityHits.districts[0]] ?? officeProvince,
      district: entityHits.districts[0],
      districts: Array.from(mergedDistricts),
      locationScope: mergedDistricts.size > 1 ? 'multi-district' : 'district',
      geoConfidence: 'inferred-district',
      geoEvidence: evidenceParts.slice(0, 3).join('; '),
      projectLocation: null,
      deliveryLocation,
      submissionLocation,
      siteVisitLocation,
      officeLocation,
    };
  }

  // If project text explicitly resolved one or more districts
  if (mergedDistricts.size > 0) {
    const districtsList = Array.from(mergedDistricts);
    const first = districtsList[0];
    const uniqueProvinces = new Set(districtsList.map((d) => DISTRICT_TO_PROVINCE[d]).filter(Boolean));
    const resolvedProvince =
      uniqueProvinces.size === 1
        ? Array.from(uniqueProvinces)[0]
        : uniqueProvinces.size > 1
          ? 'National / All Island'
          : DISTRICT_TO_PROVINCE[first] ?? null;

    return {
      province: resolvedProvince,
      district: districtsList.length === 1 ? first : first,
      districts: districtsList,
      locationScope: districtsList.length > 1 ? 'multi-district' : 'district',
      geoConfidence: matchKind === 'locality' ? 'verified-locality' : 'verified-district',
      geoEvidence: evidenceParts.slice(0, 3).join('; '),
      projectLocation:
        districtsList.length > 1
          ? `${districtsList.slice(0, 4).join(', ')}${districtsList.length > 4 ? ` +${districtsList.length - 4}` : ''}`
          : `${first}, ${DISTRICT_TO_PROVINCE[first] ?? 'Sri Lanka'}`,
      deliveryLocation,
      submissionLocation,
      siteVisitLocation,
      officeLocation,
    };
  }

  // Priority 3: Province explicitly mentioned in project text
  const projectProvince = detectProvinceFromText(projectTextNoSubmission);
  if (projectProvince) {
    return {
      province: projectProvince,
      district: null,
      districts: [],
      locationScope: 'province',
      geoConfidence: 'inferred-district',
      geoEvidence: `Province mentioned in notice text: ${projectProvince}`,
      projectLocation: `${projectProvince} Province`,
      deliveryLocation,
      submissionLocation,
      siteVisitLocation,
      officeLocation,
    };
  }

  // Priority 4: Regional/provincial source registry fallback (NOT Colombo HQ national sources!)
  if (isRegionalSource && regionalSourceDistrict) {
    return {
      province: DISTRICT_TO_PROVINCE[regionalSourceDistrict] ?? officeProvince,
      district: regionalSourceDistrict,
      districts: [regionalSourceDistrict],
      locationScope: 'district',
      geoConfidence: 'inferred-district',
      geoEvidence: `Regional source registry district (${regionalSourceDistrict}); no project district stated in text`,
      projectLocation: null,
      deliveryLocation,
      submissionLocation,
      siteVisitLocation,
      officeLocation,
    };
  }
  if (isRegionalSource && params.sourceProvince) {
    return {
      province: params.sourceProvince,
      district: null,
      districts: [],
      locationScope: 'province',
      geoConfidence: 'inferred-district',
      geoEvidence: `Regional source registry province (${params.sourceProvince}); no district stated in text`,
      projectLocation: null,
      deliveryLocation,
      submissionLocation,
      siteVisitLocation,
      officeLocation,
    };
  }

  // Otherwise: National/All-Island source with no specific project location in notice.
  // DO NOT wrongly assign to Colombo just because the ministry HQ is in Colombo!
  return {
    province: params.sourceProvince === 'National / All Island' ? 'National / All Island' : null,
    district: null,
    districts: [],
    locationScope: params.sourceProvince === 'National / All Island' ? 'nationwide' : 'unknown',
    geoConfidence: 'unknown',
    geoEvidence:
      officeLocation
        ? `No project/delivery location stated (procuring office HQ: ${officeLocation})`
        : 'No project, delivery, or regional location found in notice text',
    projectLocation: null,
    deliveryLocation,
    submissionLocation,
    siteVisitLocation,
    officeLocation,
  };
}

/**
 * Backwards-compatible wrapper over extractRichGeography.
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
  const rich = extractRichGeography(params);
  return {
    province: rich.province,
    district: rich.district,
    projectLocation: rich.projectLocation,
    officeLocation: rich.officeLocation,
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
