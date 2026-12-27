// Demo data for the mockup. Nothing here describes the real Astana.
//
// RECORDED holds the free places that our model (poc/parking-occupancy) counted in every
// CNRPark frame: one summer day per camera at a car park in Italy, a frame every 5 minutes
// from 08:05 to 18:05. The rest repeats the sample records of the October prototype.
const RECORDED = {
  A: { capacity: 51, day: '3 July 2015', free: [45, 44, 43, 43, 41, 42, 40, 41, 41, 39, 39, 37, 36, 34, 35, 35, 34, 34, 31, 31, 27, 24, 23, 22, 22, 22, 22, 22, 21, 20, 18, 14, 14, 12, 12, 12, 11, 10, 10, 9, 9, 9, 8, 7, 7, 7, 7, 7, 7, 8, 9, 8, 8, 8, 8, 8, 8, 10, 11, 12, 12, 13, 12, 13, 14, 13, 14, 14, 14, 14, 14, 14, 16, 15, 14, 15, 14, 15, 15, 17, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 18, 17, 17, 17, 18, 19, 20, 20, 21, 23, 24, 26, 28, 28, 27, 28, 29, 31, 32, 32, 32, 32, 32, 32, 33, 34, 35, 37, 36, 37] },
  B: { capacity: 53, day: '8 July 2015', free: [49, 49, 48, 48, 48, 48, 47, 47, 44, 41, 39, 37, 32, 33, 30, 29, 23, 21, 16, 10, 10, 6, 6, 3, 2, 2, 2, 2, 0, 2, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 4, 4, 4, 3, 5, 3, 5, 6, 5, 7, 7, 7, 8, 11, 10, 11, 11, 11, 12, 11, 12, 13, 13, 13, 13, 13, 12, 13, 12, 13, 13, 12, 14, 14, 11, 11, 10, 12, 9, 9, 8, 7, 9, 12, 12, 11, 12, 13, 11, 13, 17, 18, 13, 14, 16, 15, 16, 18, 19, 20, 20, 18, 18, 26, 24, 25, 23] },
}
const FIRST_READING = 8 * 60 + 5 // minutes after midnight
const STEP = 5
const TODAY = 'Fri 23 October'

// `delay` replays the same recording later in the day, `until` is where the camera stopped.
const LOTS = [
  { id: 'khan-shatyr', name: 'Khan Shatyr lot', at: [51.1325, 71.4036], camera: 'A', delay: 0 },
  { id: 'esil', name: 'Esil Boulevard lot', at: [51.1455, 71.4155], camera: 'B', delay: 0 },
  { id: 'baiterek', name: 'Baiterek lot', at: [51.1282, 71.4305], camera: 'B', delay: 240 },
  { id: 'station', name: 'Station Square lot', at: [51.1130, 71.5290], camera: 'A', delay: 0, until: 16 * 60 + 5 },
]

const CATEGORIES = {
  flood: { name: 'Flood', icon: 'waves' },
  ice: { name: 'Ice', icon: 'snowflake' },
  air_quality: { name: 'Air quality', icon: 'cloud-fog' },
  construction: { name: 'Construction', icon: 'construction' },
  road_damage: { name: 'Road damage', icon: 'triangle-alert' },
}

const HAZARDS = [
  { id: 'h1', category: 'ice', severity: 'high', title: 'Icy road, Respubliki Ave bridge', text: 'Black ice on the bridge deck and approaches. Reduce speed.', date: '23 Oct, 09:10', from: 'Administrator', at: [51.1548, 71.4300], status: 'approved' },
  { id: 'h2', category: 'flood', severity: 'medium', title: 'Flood-prone area, Ishim embankment', text: 'Water level above seasonal norm. Lower embankment paths may be closed.', date: '21 Oct, 12:00', from: 'Administrator', at: [51.1610, 71.4080], status: 'approved' },
  { id: 'h3', category: 'air_quality', severity: 'medium', title: 'Poor air, left-bank industrial zone', text: 'Elevated particulate readings reported for the area.', date: '20 Oct, 08:30', from: 'Administrator', at: [51.1190, 71.3720], status: 'approved' },
  { id: 'h4', category: 'construction', severity: 'low', title: 'Roadworks, Kabanbay Batyr St', text: 'One lane closed between two junctions until 30 Oct.', date: '18 Oct, 10:00', from: 'Administrator', at: [51.1165, 71.4010], status: 'approved' },
  { id: 'h5', category: 'ice', severity: 'medium', title: 'Ice at the bus stop, Abay Ave', text: 'Ice under the snow at the bus stop on Abay Ave.', date: '23 Oct, 14:02', from: 'Citizen', at: [51.1700, 71.4270], status: 'pending', photo: true },
  { id: 'h6', category: 'flood', severity: 'medium', title: 'Water in the Saryarka underpass', text: 'Water about 20 cm deep in the Saryarka underpass.', date: '23 Oct, 15:40', from: 'Citizen', at: [51.1640, 71.4020], status: 'pending' },
]

const EVENTS = [
  { id: 'e1', name: 'Astana City Run', place: 'Botanical Garden', day: 23, month: 'Oct', time: '18:30 to 21:00', outdoor: true, wind: true, at: [51.1060, 71.4170], status: 'approved' },
  { id: 'e2', name: 'Local Makers Market', place: 'EXPO grounds', day: 29, month: 'Oct', time: '10:00 to 18:00', outdoor: false, wind: false, at: [51.0900, 71.4160], status: 'approved' },
  { id: 'e3', name: 'Ice Sculpture Festival', place: 'Presidential Park', day: 28, month: 'Oct', time: '12:00 to 20:00', outdoor: true, wind: false, date: '23 Oct, 13:15', at: [51.1235, 71.4640], status: 'pending' },
]

const ALERT = { gust: 17, threshold: 15, from: '18:00', until: '23:00', provider: 'Open-Meteo', updated: '16:00' }
const ADVICE = ['Secure loose objects on balconies', 'Avoid open areas during strong gusts', 'Allow extra time for outdoor travel']
