// Realistic large sample dataset matching the exact FastAPI /api/v1 shapes.
// Used ONLY as a merge/fallback when USE_MOCK_FILL is enabled.

const RAW_VILLAGES = [
  // Sangrur (16)
  ['PB-SNG-0142', 'Bhawanigarh', 'Sangrur', 75.998, 30.265, 1185, 'READY_SOON', '2026-10-22', 4120, 'HIGH', 'Urgent'],
  ['PB-SNG-0187', 'Dirba', 'Sangrur', 75.991, 30.071, 860, 'GROWING', '2026-11-04', 2860, 'MEDIUM', 'Watch'],
  ['PB-SNG-0103', 'Sunam', 'Sangrur', 75.799, 30.128, 1340, 'READY_SOON', '2026-10-20', 4680, 'HIGH', 'Urgent'],
  ['PB-SNG-0118', 'Lehragaga', 'Sangrur', 75.812, 29.942, 1090, 'READY_SOON', '2026-10-24', 3790, 'MEDIUM', 'Soon'],
  ['PB-SNG-0124', 'Dhuri', 'Sangrur', 75.868, 30.371, 980, 'HARVESTED', '2026-10-16', 3420, 'HIGH', 'On track'],
  ['PB-SNG-0135', 'Malerkotla', 'Sangrur', 75.879, 30.525, 1120, 'READY_SOON', '2026-10-25', 3890, 'MEDIUM', 'Soon'],
  ['PB-SNG-0151', 'Longowal', 'Sangrur', 75.676, 30.198, 1050, 'READY_SOON', '2026-10-21', 3650, 'HIGH', 'Urgent'],
  ['PB-SNG-0159', 'Sherpur', 'Sangrur', 75.741, 30.431, 890, 'GROWING', '2026-11-02', 3010, 'MEDIUM', 'Watch'],
  ['PB-SNG-0164', 'Moonak', 'Sangrur', 75.893, 29.832, 1210, 'READY_SOON', '2026-10-23', 4210, 'HIGH', 'Soon'],
  ['PB-SNG-0172', 'Chhajli', 'Sangrur', 75.855, 30.042, 760, 'HARVESTED', '2026-10-15', 2640, 'HIGH', 'On track'],
  ['PB-SNG-0179', 'Kanoi', 'Sangrur', 75.835, 30.231, 940, 'READY_SOON', '2026-10-26', 3260, 'MEDIUM', 'Watch'],
  ['PB-SNG-0192', 'Ghabdan', 'Sangrur', 75.944, 30.221, 810, 'GROWING', '2026-11-06', 2790, 'LOW', 'On track'],
  ['PB-SNG-0198', 'Balad Kalan', 'Sangrur', 76.042, 30.289, 1020, 'READY_SOON', '2026-10-24', 3540, 'HIGH', 'Soon'],
  ['PB-SNG-0204', 'nadampur', 'Sangrur', 76.091, 30.244, 880, 'GROWING', '2026-11-03', 3040, 'MEDIUM', 'Watch'],
  ['PB-SNG-0211', 'Mehlan', 'Sangrur', 75.921, 30.145, 970, 'READY_SOON', '2026-10-22', 3380, 'HIGH', 'Urgent'],
  ['PB-SNG-0219', 'Ubhawal', 'Sangrur', 75.775, 30.292, 910, 'HARVESTED', '2026-10-17', 3180, 'HIGH', 'On track'],

  // Tarn Taran (14)
  ['PB-TTN-0031', 'Patti', 'Tarn Taran', 74.856, 31.281, 1423, 'HARVESTED', '2026-10-18', 5180, 'HIGH', 'On track'],
  ['PB-TTN-0042', 'Bhikhiwind', 'Tarn Taran', 74.702, 31.341, 1290, 'READY_SOON', '2026-10-21', 4490, 'HIGH', 'Urgent'],
  ['PB-TTN-0048', 'Khadur Sahib', 'Tarn Taran', 75.118, 31.434, 1150, 'READY_SOON', '2026-10-23', 3980, 'MEDIUM', 'Soon'],
  ['PB-TTN-0053', 'Goindwal', 'Tarn Taran', 75.146, 31.375, 1080, 'GROWING', '2026-11-01', 3740, 'MEDIUM', 'Watch'],
  ['PB-TTN-0061', 'Chohla Sahib', 'Tarn Taran', 74.991, 31.298, 1240, 'READY_SOON', '2026-10-22', 4310, 'HIGH', 'Urgent'],
  ['PB-TTN-0067', 'Naushehra Pannuan', 'Tarn Taran', 74.962, 31.396, 990, 'HARVESTED', '2026-10-15', 3410, 'HIGH', 'On track'],
  ['PB-TTN-0074', 'Jhabal', 'Tarn Taran', 74.791, 31.512, 1040, 'READY_SOON', '2026-10-25', 3610, 'MEDIUM', 'Soon'],
  ['PB-TTN-0082', 'Valtoha', 'Tarn Taran', 74.661, 31.224, 1180, 'READY_SOON', '2026-10-20', 4090, 'HIGH', 'Urgent'],
  ['PB-TTN-0089', 'Khem Karan', 'Tarn Taran', 74.568, 31.148, 1310, 'GROWING', '2026-11-05', 4520, 'LOW', 'Watch'],
  ['PB-TTN-0094', 'Harike', 'Tarn Taran', 74.948, 31.161, 870, 'HARVESTED', '2026-10-17', 2980, 'HIGH', 'On track'],
  ['PB-TTN-0101', 'Sarhali Kalan', 'Tarn Taran', 74.922, 31.335, 1010, 'READY_SOON', '2026-10-24', 3510, 'MEDIUM', 'Soon'],
  ['PB-TTN-0108', 'Dhotian', 'Tarn Taran', 75.041, 31.362, 920, 'GROWING', '2026-11-03', 3190, 'LOW', 'On track'],
  ['PB-TTN-0114', 'Gandiwind', 'Tarn Taran', 74.765, 31.461, 960, 'READY_SOON', '2026-10-27', 3320, 'MEDIUM', 'Watch'],
  ['PB-TTN-0122', 'Fatehabad', 'Tarn Taran', 75.084, 31.391, 1070, 'READY_SOON', '2026-10-23', 3710, 'HIGH', 'Soon'],

  // Bathinda (12)
  ['PB-BTI-0011', 'Rampura Phul', 'Bathinda', 75.238, 30.267, 1360, 'READY_SOON', '2026-10-21', 4740, 'HIGH', 'Urgent'],
  ['PB-BTI-0018', 'Talwandi Sabo', 'Bathinda', 75.086, 29.987, 1280, 'READY_SOON', '2026-10-23', 4420, 'HIGH', 'Urgent'],
  ['PB-BTI-0024', 'Maur Mandi', 'Bathinda', 75.249, 30.081, 1140, 'READY_SOON', '2026-10-25', 3960, 'MEDIUM', 'Soon'],
  ['PB-BTI-0032', 'Goniana', 'Bathinda', 74.912, 30.319, 980, 'HARVESTED', '2026-10-16', 3390, 'HIGH', 'On track'],
  ['PB-BTI-0039', 'Bhucho Mandi', 'Bathinda', 75.061, 30.236, 1090, 'READY_SOON', '2026-10-24', 3780, 'MEDIUM', 'Soon'],
  ['PB-BTI-0045', 'Nathana', 'Bathinda', 75.118, 30.332, 920, 'GROWING', '2026-11-02', 3180, 'LOW', 'Watch'],
  ['PB-BTI-0052', 'Sangat', 'Bathinda', 74.828, 30.089, 1030, 'READY_SOON', '2026-10-26', 3560, 'MEDIUM', 'Watch'],
  ['PB-BTI-0059', 'Kot Shamir', 'Bathinda', 75.018, 30.125, 860, 'HARVESTED', '2026-10-18', 2960, 'HIGH', 'On track'],
  ['PB-BTI-0064', 'Bhagta Bhai Ka', 'Bathinda', 75.125, 30.481, 1190, 'READY_SOON', '2026-10-22', 4130, 'HIGH', 'Soon'],
  ['PB-BTI-0071', 'Ballianwali', 'Bathinda', 75.291, 30.184, 940, 'GROWING', '2026-11-04', 3240, 'MEDIUM', 'Watch'],
  ['PB-BTI-0078', 'Lehra Mohabbat', 'Bathinda', 75.166, 30.258, 1220, 'READY_SOON', '2026-10-20', 4250, 'HIGH', 'Urgent'],
  ['PB-BTI-0083', 'Bhisiana', 'Bathinda', 74.764, 30.278, 840, 'HARVESTED', '2026-10-15', 2890, 'HIGH', 'On track'],
]

export const mockVillages = RAW_VILLAGES.map(
  ([id, name, district, lon, lat, area, status, harvestDate, tonnes, confidence, priorityLabel]) => ({
    village_id: id,
    village_name: name.charAt(0).toUpperCase() + name.slice(1),
    district,
    centroid: { type: 'Point', coordinates: [lon, lat] },
    paddy_area_ha: area,
    harvest_status: status,
    expected_harvest_date: harvestDate,
    expected_straw_tonnes: tonnes,
    confidence,
    priority_label: priorityLabel,
  })
)

export const mockBuyers = [
  { id: 'B-012', name: 'Verbio India Biogas', type: 'BIOGAS', coordinates: [75.91, 30.29], capacity_t_per_day: 220, utilization_pct: 100, price_per_tonne_inr: 1920, district: 'Sangrur' },
  { id: 'B-004', name: 'Malwa Biomass', type: 'POWER', coordinates: [75.17, 30.24], capacity_t_per_day: 180, utilization_pct: 86, price_per_tonne_inr: 1780, district: 'Bathinda' },
  { id: 'B-015', name: 'GreenPellet Sangrur', type: 'PELLET', coordinates: [75.81, 30.16], capacity_t_per_day: 150, utilization_pct: 92, price_per_tonne_inr: 1850, district: 'Sangrur' },
  { id: 'B-019', name: 'Tarn Taran Biogas', type: 'BIOGAS', coordinates: [74.93, 31.34], capacity_t_per_day: 140, utilization_pct: 78, price_per_tonne_inr: 1720, district: 'Tarn Taran' },
  { id: 'B-022', name: 'Punjab BioPower Ltd', type: 'POWER', coordinates: [75.73, 30.38], capacity_t_per_day: 200, utilization_pct: 88, price_per_tonne_inr: 1810, district: 'Sangrur' },
  { id: 'B-027', name: 'Bathinda Briquettes', type: 'PELLET', coordinates: [74.95, 30.19], capacity_t_per_day: 110, utilization_pct: 74, price_per_tonne_inr: 1690, district: 'Bathinda' },
  { id: 'B-031', name: 'Doaba BioEnergy', type: 'BIOGAS', coordinates: [75.09, 31.41], capacity_t_per_day: 130, utilization_pct: 81, price_per_tonne_inr: 1760, district: 'Tarn Taran' },
  { id: 'B-035', name: 'Satluj Pellet Co.', type: 'PELLET', coordinates: [75.29, 30.14], capacity_t_per_day: 95, utilization_pct: 69, price_per_tonne_inr: 1650, district: 'Bathinda' },
]

export const mockMatches = [
  { match_id: 'M-1001', village_id: 'PB-SNG-0142', status: 'PROPOSED', tonnes: 1250, buyer: { id: 'B-012', name: 'Verbio India Biogas', type: 'BIOGAS', distance_km: 16 }, baler: { id: 'BL-04' }, truck: { id: 'TR-18' }, pickup_date: '2026-10-25', price_per_tonne_inr: 1920, net_to_farmers_inr: 1625000, stage: 'In Transit', note: 'Pending crew dispatch • 16 tons/trip', created_at: '2026-10-19T08:30:00Z' },
  { match_id: 'M-1002', village_id: 'PB-BTI-0078', status: 'CONFIRMED', tonnes: 840, buyer: { id: 'B-004', name: 'Malwa Biomass', type: 'POWER', distance_km: 22 }, baler: { id: 'BL-09' }, truck: { id: 'TR-22' }, pickup_date: '2026-10-24', price_per_tonne_inr: 1780, net_to_farmers_inr: 1092000, stage: 'Baled', note: 'Scheduled • 3 trucks assigned', created_at: '2026-10-18T10:15:00Z' },
  { match_id: 'M-1003', village_id: 'PB-SNG-0103', status: 'PROPOSED', tonnes: 620, buyer: { id: 'B-015', name: 'GreenPellet Sangrur', type: 'PELLET', distance_km: 14 }, baler: { id: 'BL-02' }, truck: { id: 'TR-11' }, pickup_date: '2026-10-26', price_per_tonne_inr: 1850, net_to_farmers_inr: 812200, stage: 'Assigned', note: 'Awaiting farmer confirmation', created_at: '2026-10-19T09:05:00Z' },
  { match_id: 'M-1004', village_id: 'PB-TTN-0031', status: 'COMPLETED', tonnes: 518, buyer: { id: 'B-019', name: 'Tarn Taran Biogas', type: 'BIOGAS', distance_km: 18 }, baler: { id: 'BL-07' }, truck: { id: 'TR-06' }, pickup_date: '2026-10-19', price_per_tonne_inr: 1720, net_to_farmers_inr: 668220, stage: 'Delivered', note: 'Completed • Weighbridge verified', created_at: '2026-10-15T11:20:00Z' },
  { match_id: 'M-1005', village_id: 'PB-SNG-0151', status: 'CONFIRMED', tonnes: 480, buyer: { id: 'B-022', name: 'Punjab BioPower Ltd', type: 'POWER', distance_km: 25 }, baler: { id: 'BL-12' }, truck: { id: 'TR-31' }, pickup_date: '2026-10-24', price_per_tonne_inr: 1810, net_to_farmers_inr: 614400, stage: 'In Transit', note: 'Active convoy • 24 km haul', created_at: '2026-10-18T14:10:00Z' },
  { match_id: 'M-1006', village_id: 'PB-BTI-0011', status: 'PROPOSED', tonnes: 710, buyer: { id: 'B-027', name: 'Bathinda Briquettes', type: 'PELLET', distance_km: 29 }, baler: { id: 'BL-15' }, truck: { id: 'TR-19' }, pickup_date: '2026-10-27', price_per_tonne_inr: 1690, net_to_farmers_inr: 859100, stage: 'Assigned', note: 'Pending baler slot', created_at: '2026-10-19T07:45:00Z' },
  { match_id: 'M-1007', village_id: 'PB-TTN-0042', status: 'CONFIRMED', tonnes: 560, buyer: { id: 'B-031', name: 'Doaba BioEnergy', type: 'BIOGAS', distance_km: 34 }, baler: { id: 'BL-03' }, truck: { id: 'TR-09' }, pickup_date: '2026-10-23', price_per_tonne_inr: 1760, net_to_farmers_inr: 705600, stage: 'Baled', note: 'Baling 80% complete', created_at: '2026-10-17T16:30:00Z' },
  { match_id: 'M-1008', village_id: 'PB-BTI-0018', status: 'PROPOSED', tonnes: 430, buyer: { id: 'B-035', name: 'Satluj Pellet Co.', type: 'PELLET', distance_km: 26 }, baler: { id: 'BL-14' }, truck: { id: 'TR-28' }, pickup_date: '2026-10-28', price_per_tonne_inr: 1650, net_to_farmers_inr: 503100, stage: 'Assigned', note: 'Pending buyer confirmation', created_at: '2026-10-19T10:00:00Z' },
  { match_id: 'M-1009', village_id: 'PB-SNG-0124', status: 'COMPLETED', tonnes: 390, buyer: { id: 'B-012', name: 'Verbio India Biogas', type: 'BIOGAS', distance_km: 19 }, baler: { id: 'BL-01' }, truck: { id: 'TR-04' }, pickup_date: '2026-10-17', price_per_tonne_inr: 1920, net_to_farmers_inr: 507000, stage: 'Delivered', note: 'Delivered & settled', created_at: '2026-10-14T08:00:00Z' },
  { match_id: 'M-1010', village_id: 'PB-TTN-0061', status: 'CONFIRMED', tonnes: 510, buyer: { id: 'B-019', name: 'Tarn Taran Biogas', type: 'BIOGAS', distance_km: 12 }, baler: { id: 'BL-08' }, truck: { id: 'TR-15' }, pickup_date: '2026-10-24', price_per_tonne_inr: 1720, net_to_farmers_inr: 657900, stage: 'In Transit', note: '16 tons/load • En route', created_at: '2026-10-18T12:00:00Z' },
  { match_id: 'M-1011', village_id: 'PB-SNG-0164', status: 'PROPOSED', tonnes: 445, buyer: { id: 'B-015', name: 'GreenPellet Sangrur', type: 'PELLET', distance_km: 32 }, baler: { id: 'BL-05' }, truck: { id: 'TR-21' }, pickup_date: '2026-10-29', price_per_tonne_inr: 1850, net_to_farmers_inr: 560700, stage: 'Assigned', note: 'Route queued', created_at: '2026-10-19T11:15:00Z' },
  { match_id: 'M-1012', village_id: 'PB-BTI-0032', status: 'CANCELLED', tonnes: 300, buyer: { id: 'B-004', name: 'Malwa Biomass', type: 'POWER', distance_km: 27 }, baler: { id: 'BL-10' }, truck: { id: 'TR-24' }, pickup_date: '2026-10-20', price_per_tonne_inr: 1780, net_to_farmers_inr: 0, stage: 'Assigned', note: 'Reassigned due to moisture', created_at: '2026-10-16T09:30:00Z' },
]

const BURN_BASES = [
  ['TR-4025', 'PB-SNG-0142', 75.998, 30.265, '2026-10-28', 'HIGH', 'VIIRS/MODIS', 92, 'High-Risk', 8, true, 16.4, 'SW 14 km/h • Dry stubble corridor'],
  ['TR-4029', 'PB-SNG-0187', 75.991, 30.071, '2026-10-28', 'HIGH', 'VIIRS/MODIS', 88, 'High-Risk', 6, true, 12.1, 'NW 11 km/h • Cluster near Dirba canal'],
  ['TR-4031', 'PB-SNG-0103', 75.799, 30.128, '2026-10-27', 'HIGH', 'VIIRS', 84, 'High-Risk', 5, true, 9.8, 'W 9 km/h • Thermal anomaly >340K'],
  ['TR-4034', 'PB-TTN-0042', 74.702, 31.341, '2026-10-27', 'HIGH', 'VIIRS/MODIS', 81, 'High-Risk', 5, true, 11.2, 'NW 16 km/h • Border belt alert'],
  ['TR-4019', 'PB-BTI-0011', 75.238, 30.267, '2026-10-27', 'MEDIUM', 'MODIS', 68, 'Active', 3, false, 5.4, 'SW 8 km/h • Smoke plume observed'],
  ['TR-4018', 'PB-SNG-0151', 75.676, 30.198, '2026-10-26', 'MEDIUM', 'VIIRS', 64, 'Dispatched', 3, false, 4.9, 'W 10 km/h • Field team en route'],
  ['TR-4015', 'PB-TTN-0061', 74.991, 31.298, '2026-10-26', 'MEDIUM', 'VIIRS/MODIS', 61, 'Controlled', 2, false, 3.2, 'Calm • Extinguished by panchayat'],
  ['TR-4012', 'PB-BTI-0018', 75.086, 29.987, '2026-10-26', 'LOW', 'MODIS', 42, 'Controlled', 1, false, 1.8, 'SW 6 km/h • Verified crop-clear'],
  ['TR-4009', 'PB-SNG-0135', 75.879, 30.525, '2026-10-25', 'MEDIUM', 'VIIRS', 58, 'Controlled', 2, false, 3.6, 'NW 7 km/h • Baler deployed'],
  ['TR-4007', 'PB-TTN-0082', 74.661, 31.224, '2026-10-25', 'LOW', 'MODIS', 39, 'Controlled', 1, false, 1.4, 'Calm • False-positive brick kiln'],
  ['TR-4004', 'PB-BTI-0078', 75.166, 30.258, '2026-10-24', 'MEDIUM', 'VIIRS', 63, 'Dispatched', 3, true, 6.1, 'W 12 km/h • Inspection underway'],
  ['TR-4002', 'PB-SNG-0211', 75.921, 30.145, '2026-10-24', 'LOW', 'VIIRS', 35, 'Controlled', 1, false, 1.1, 'SW 5 km/h • Verified mulched'],
  ['TR-3998', 'PB-TTN-0048', 75.118, 31.434, '2026-10-24', 'LOW', 'MODIS', 31, 'Controlled', 1, false, 0.9, 'Calm • Cleared'],
  ['TR-3995', 'PB-BTI-0024', 75.249, 30.081, '2026-10-23', 'LOW', 'VIIRS', 44, 'Controlled', 2, false, 2.1, 'NW 9 km/h • Verified controlled'],
  ['TR-3991', 'PB-SNG-0118', 75.812, 29.942, '2026-10-23', 'LOW', 'MODIS', 29, 'Controlled', 1, false, 0.8, 'Calm • Verified'],
  ['TR-3988', 'PB-TTN-0074', 74.791, 31.512, '2026-10-22', 'LOW', 'VIIRS', 36, 'Controlled', 1, false, 1.2, 'W 6 km/h • Verified'],
  ['TR-3984', 'PB-BTI-0064', 75.125, 30.481, '2026-10-22', 'LOW', 'VIIRS/MODIS', 41, 'Controlled', 2, false, 2.0, 'SW 8 km/h • Verified'],
  ['TR-3980', 'PB-SNG-0198', 76.042, 30.289, '2026-10-21', 'LOW', 'VIIRS', 27, 'Controlled', 1, false, 0.7, 'Calm • Verified'],
]

export const mockBurnEvents = BURN_BASES.map(
  ([id, vid, lon, lat, dt, conf, sat, score, status, pts, scar, area, vector]) => ({
    event_id: id,
    village_id: vid,
    location: { type: 'Point', coordinates: [lon, lat] },
    detected_on: dt,
    confidence: conf,
    satellite: sat,
    score,
    status,
    work_vector: vector,
    evidence: { fire_points: pts, burn_scar_detected: scar, burn_area_ha: area },
    source: `${sat} (NASA FIRMS + Sentinel-2)`,
  })
)

export function mockForecastFor(village) {
  const v = village || mockVillages[0]
  const exp = v.expected_harvest_date
  const d = new Date(`${exp}T12:00:00`)
  const earliest = new Date(d.getTime() - 4 * 86400000).toISOString().slice(0, 10)
  const latest = new Date(d.getTime() + 5 * 86400000).toISOString().slice(0, 10)
  return {
    village_id: v.village_id,
    season: 'Kharif 2026',
    harvest: {
      expected_date: exp,
      earliest_date: earliest,
      latest_date: latest,
    },
    straw: {
      paddy_area_ha: v.paddy_area_ha,
      expected_tonnes: v.expected_straw_tonnes,
      low_tonnes: Math.round(v.expected_straw_tonnes * 0.88),
      high_tonnes: Math.round(v.expected_straw_tonnes * 1.12),
    },
    confidence: {
      tag: v.confidence,
      reasons: [
        'Sentinel-2 NDVI drop curve indicates peak grain maturity',
        '14-day IMD dry-spell forecast supports baler access',
        'Historical straw-to-grain ratio 1.50 (Hiloidhari et al.)',
      ],
    },
    model_version: 'rc-phenology-2.1',
    generated_at: '2026-10-19T06:00:00Z',
  }
}

export function mockDecisionFor(villageId) {
  return {
    village_id: villageId || 'PB-SNG-0142',
    per_tonne_inr: {
      keep: { gain: 640, cost: 310, net: 330 },
      sell: { gain: 1920, cost: 880, net: 1040 },
      feed: { gain: 1150, cost: 520, net: 630 },
    },
    best_option: 'sell',
    break_even_price_per_tonne_inr: 880,
    price_range_inr: { low: 880, high: 2208 },
    assumptions: {
      fertilizer_value_per_tonne: 640,
      baling_cost_per_tonne: 450,
      transport_cost_per_tonne_per_km: 12,
      distance_km: 36,
      diesel_price_per_litre: 90,
    },
    confidence: {
      tag: 'HIGH',
      reasons: [
        'Active biogas buyer within 16–36 km radius',
        'Current baler fleet availability confirmed',
      ],
    },
    generated_at: '2026-10-19T06:00:00Z',
  }
}
