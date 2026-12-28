// Fictional examples exclusively for opt-in local/review preview. Never served as live data.
const example = { extraBeds: '', previousLarps: '', food: '', cleaning: '', accessibility: '', notes: '', listed: '', linkFields: { website: [], maps: [], media: [], links: [] }, linkNotes:{ website:'',maps:'',media:'',links:'' } };
export const demoDirectory = {
  regions: ['Nordjylland', 'Midtjylland', 'Sønderjylland', 'Fyn og øer', 'Vest- og Midtsjælland', 'Nordsjælland', 'Hovedstaden og Amager', 'Bornholm', 'Andre Lande'],
  categories: ['Lokaler med plads til 50-100 deltagere', 'Hytter med soveplads', 'Grønt område med teltplads/shelter m/u toiletfaciliteter'],
  legend: [{ label: 'Antal overnattende', description: 'Antal sengepladser, ikke telte.' }, { label: 'Udendørs areal', description: 'Areal i kvadratmeter; ? betyder ukendt størrelse.' }],
  venues: [
    { ...example, id: 'demo-1', name: 'Eksempel: Skovgården', region: 'Midtjylland', place: 'Fiktiv lokation', beds: '80', type: 'Lokaler med plads til 50-100 deltagere', outdoor: '12000', extraBeds: '10', food: 'Køkken', accessibility: 'Ja', notes: 'Fiktivt eksempel til designgennemgang.', coordinates: { lat: 56.15, lng: 9.40, approximate: false } },
    { ...example, id: 'demo-2', name: 'Eksempel: Kysthytten', region: 'Fyn og øer', place: 'Fiktiv lokation', beds: '24', type: 'Hytter med soveplads', outdoor: '2500', accessibility: 'Delvist', coordinates: { lat: 55.35, lng: 10.36, approximate: false } },
    { ...example, id: 'demo-3', name: 'Eksempel: Engen', region: 'Nordsjælland', place: 'Fiktiv lokation', beds: '?', type: 'Grønt område med teltplads/shelter m/u toiletfaciliteter', outdoor: '?', coordinates: { lat: 56.04, lng: 12.25, approximate: true } },
  ],
};
