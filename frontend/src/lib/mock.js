export const sampleLabel = 'Sample data'

export const mockVillages = [
  { village_id: 'PB-SNG-0142', village_name: 'Bhawanigarh', district: 'Sangrur', centroid: { type: 'Point', coordinates: [75.66, 30.25] }, paddy_area_ha: 118.5, harvest_status: 'READY_SOON', expected_harvest_date: '2026-11-06', expected_straw_tonnes: 410, confidence: 'MEDIUM' },
  { village_id: 'PB-SNG-0187', village_name: 'Dirba', district: 'Sangrur', centroid: { type: 'Point', coordinates: [75.99, 30.07] }, paddy_area_ha: 86, harvest_status: 'GROWING', expected_harvest_date: '2026-11-18', expected_straw_tonnes: 286, confidence: 'LOW' },
  { village_id: 'PB-TTN-0031', village_name: 'Patti', district: 'Tarn Taran', centroid: { type: 'Point', coordinates: [74.93, 31.28] }, paddy_area_ha: 142.3, harvest_status: 'HARVESTED', expected_harvest_date: '2026-10-29', expected_straw_tonnes: 518, confidence: 'HIGH' },
]

export const mockMatches = [
  { match_id: 'M-1001', village_id: 'PB-SNG-0142', status: 'PROPOSED', tonnes: 410, buyer: { id: 'B-012', name: 'GreenPellet Sangrur', type: 'PELLET', distance_km: 31 }, baler: { id: 'BL-04' }, truck: { id: 'TR-18' }, pickup_date: '2026-11-08', price_per_tonne_inr: 1850, net_to_farmers_inr: 131200, saving_vs_burning_note: 'Selling adds estimated value and avoids a field burn.', created_at: '2026-10-28T08:30:00Z' },
  { match_id: 'M-1002', village_id: 'PB-TTN-0031', status: 'CONFIRMED', tonnes: 518, buyer: { id: 'B-004', name: 'Tarn Taran Biogas', type: 'BIOGAS', distance_km: 18 }, baler: { id: 'BL-09' }, truck: { id: 'TR-22' }, pickup_date: '2026-10-31', price_per_tonne_inr: 1720, net_to_farmers_inr: 891000, saving_vs_burning_note: 'Confirmed collection supports lower local burn risk.', created_at: '2026-10-27T10:15:00Z' },
]

export const mockBurnEvents = [
  { event_id: 'F-2201', village_id: 'PB-SNG-0187', location: { type: 'Point', coordinates: [75.99, 30.07] }, detected_on: '2026-10-28', confidence: 'HIGH', evidence: { fire_points: 7, burn_scar_detected: true, burn_area_ha: 14.2 }, source: 'NASA FIRMS + Sentinel-2' },
  { event_id: 'F-2202', village_id: 'PB-SNG-0142', location: { type: 'Point', coordinates: [75.66, 30.25] }, detected_on: '2026-10-27', confidence: 'MEDIUM', evidence: { fire_points: 3, burn_scar_detected: false, burn_area_ha: 5.8 }, source: 'NASA FIRMS' },
]
