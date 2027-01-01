// Match only observed, source-defined labels. Filter values always retain the original string.
const normalize = (value: string) => value.trim().toLocaleLowerCase('da-DK');
const labelKeys: Readonly<Record<'region' | 'type' | 'accessibility', Readonly<Record<string, string>>>> = {
  region: {
    "nordjylland": "venues.regionLabels.northJutland",
    "midtjylland": "venues.regionLabels.centralJutland",
    "sønderjylland": "venues.regionLabels.southJutland",
    "fyn og øer": "venues.regionLabels.funen",
    "vest- og midtsjælland": "venues.regionLabels.westCentralZealand",
    "nordsjælland": "venues.regionLabels.northZealand",
    "hovedstaden og amager": "venues.regionLabels.capital",
    "bornholm": "venues.regionLabels.bornholm",
    "sydsjælland inkl. lolland og falster": "venues.regionLabels.southZealand",
    "andre lande": "venues.regionLabels.otherCountries",
  },
  type: {
    "lokaler med plads til <50 deltagere": "venues.categoryLabels.indoorsSmall",
    "lokaler med plads til 50-100 deltagere": "venues.categoryLabels.indoorsMedium",
    "lokaler med plads til 100+ deltagere": "venues.categoryLabels.indoorsLarge",
    "lokaler med plads til <50 deltagere inkl grønt område": "venues.categoryLabels.outdoorsSmall",
    "lokaler med plads til 50-100 deltagere inkl. grønt område": "venues.categoryLabels.outdoorsMedium",
    "lokaler med plads til +100 deltagere inkl. grønt område": "venues.categoryLabels.outdoorsLarge",
    "hytter med soveplads": "venues.categoryLabels.cabinsBeds",
    "hytter uden/med få sovepladser": "venues.categoryLabels.cabinsFewBeds",
    "grønt område med teltplads/shelter m/u toiletfaciliteter": "venues.categoryLabels.camping",
    "grønt område m/u toiletfaciliteter u/overnatning": "venues.categoryLabels.noOvernight",
    "lokale og have med plads til max 50 deltagere": "venues.categoryLabels.garden50",
  },
  accessibility: {
    "ja": "venues.accessLabels.yes",
    "nej": "venues.accessLabels.no",
    "delvist": "venues.accessLabels.partial",
  },
};

export function venueDisplayLabel(field: string, value: string, translate: (key: string) => string): string {
  if (!value) return translate('venues.unknown');
  if (Object.hasOwn(labelKeys, field)) {
    const labels = labelKeys[field as keyof typeof labelKeys];
    const normalized = normalize(value);
    if (Object.hasOwn(labels, normalized)) {
      const key = labels[normalized];
      const translated = translate(key);
      if (translated !== key) return translated;
    }
  }
  return value;
}

// The sheet has no per-value language metadata. Only exact, reviewed Danish prose
// is tagged here; unknown/new/mixed source text is not assigned a language by guess.
const reviewedDanishProse = new Set([
  'Nej. Mangler kørestolsvenligt toilet. Ellers ja.',
  'Til dels. Der er ikke egnet toilet og døre er lidt smalle.',
  'Ja. De har terrængåenede kørestole og kørestol egnet overnatning og bad/WC. Selve området er udendørs og ufremkommeligt.',
  'Rum m op til 6 køjer i to fløje. Pejsestue i midten',
]);

export function venueSourceLanguage(value: string): 'da' | null {
  return reviewedDanishProse.has(value.trim()) ? 'da' : null;
}
