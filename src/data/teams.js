// Fictional college basketball programs, split into three divisions.
// Each program has its own colours, prestige (1-5) and arena.

export const TEAMS = [
  // ------------------------------------------------------------ Division I
  { id: 'northgate', name: 'Northgate University', short: 'NOR', division: 1, prestige: 4, colors: ['#c8102e', '#ffd43b'], arena: 'Northgate Pavilion', city: 'Northgate, MA' },
  { id: 'lakeview', name: 'Lakeview State', short: 'LVS', division: 1, prestige: 4, colors: ['#1d4e89', '#f77f00'], arena: 'Lakeview Arena', city: 'Lakeview, OH' },
  { id: 'cedarfalls', name: 'Cedar Falls University', short: 'CFU', division: 1, prestige: 3, colors: ['#2d6a4f', '#f3e3c8'], arena: 'Cedar Falls Fieldhouse', city: 'Cedar Falls, IA' },
  { id: 'redstone', name: 'Redstone University', short: 'RDS', division: 1, prestige: 5, colors: ['#9d0208', '#f5f5f5'], arena: 'Redstone Coliseum', city: 'Redstone, TX' },
  { id: 'baycity', name: 'Bay City College', short: 'BCC', division: 1, prestige: 3, colors: ['#0f8b8d', '#ffd43b'], arena: 'Bay City Civic Arena', city: 'Bay City, CA' },
  { id: 'summit', name: 'Summit University', short: 'SMT', division: 1, prestige: 5, colors: ['#5a189a', '#c0c0c0'], arena: 'Summit Dome', city: 'Summit, CO' },
  { id: 'ironwood', name: 'Ironwood State', short: 'IWS', division: 1, prestige: 4, colors: ['#e85d04', '#161616'], arena: 'Ironwood Center', city: 'Ironwood, MI' },
  { id: 'crestline', name: 'Crestline University', short: 'CRL', division: 1, prestige: 2, colors: ['#1c7ed6', '#f5f5f5'], arena: 'Crestline Gym', city: 'Crestline, WA' },
  { id: 'harborpoint', name: 'Harbor Point College', short: 'HPC', division: 1, prestige: 3, colors: ['#0b2545', '#ffd43b'], arena: 'Harbor Point Arena', city: 'Harbor Point, NY' },
  { id: 'pinehurst', name: 'Pinehurst University', short: 'PNH', division: 1, prestige: 2, colors: ['#1b4332', '#f5f5f5'], arena: 'Pinehurst Hall', city: 'Pinehurst, NC' },
  { id: 'grandprairie', name: 'Grand Prairie University', short: 'GPU', division: 1, prestige: 4, colors: ['#7b2cbf', '#f3e3c8'], arena: 'Grand Prairie Arena', city: 'Grand Prairie, TX' },
  { id: 'silvercreek', name: 'Silver Creek College', short: 'SCC', division: 1, prestige: 1, colors: ['#495057', '#ff922b'], arena: 'Silver Creek Gymnasium', city: 'Silver Creek, NV' },

  // ----------------------------------------------------------- Division II
  { id: 'maplewood', name: 'Maplewood College', short: 'MPW', division: 2, prestige: 3, colors: ['#2b8a3e', '#ffd43b'], arena: 'Maplewood Fieldhouse', city: 'Maplewood, VT' },
  { id: 'canyonstate', name: 'Canyon State', short: 'CNS', division: 2, prestige: 3, colors: ['#c92a2a', '#ffd43b'], arena: 'Canyon State Arena', city: 'Canyon, AZ' },
  { id: 'brookfield', name: 'Brookfield University', short: 'BRK', division: 2, prestige: 2, colors: ['#1d3557', '#f3e3c8'], arena: 'Brookfield Gym', city: 'Brookfield, WI' },
  { id: 'ashford', name: 'Ashford College', short: 'ASH', division: 2, prestige: 2, colors: ['#6a4c93', '#f5f5f5'], arena: 'Ashford Center', city: 'Ashford, KY' },
  { id: 'eastport', name: 'Eastport University', short: 'EPT', division: 2, prestige: 3, colors: ['#0f8b8d', '#f5f5f5'], arena: 'Eastport Arena', city: 'Eastport, ME' },
  { id: 'foxglove', name: 'Foxglove College', short: 'FOX', division: 2, prestige: 1, colors: ['#e8590c', '#1d3557'], arena: 'Foxglove Gymnasium', city: 'Foxglove, OR' },
  { id: 'stonebridge', name: 'Stonebridge University', short: 'STB', division: 2, prestige: 2, colors: ['#6c757d', '#7b2cbf'], arena: 'Stonebridge Hall', city: 'Stonebridge, PA' },
  { id: 'willowbend', name: 'Willow Bend College', short: 'WLB', division: 2, prestige: 1, colors: ['#40916c', '#f5f5f5'], arena: 'Willow Bend Fieldhouse', city: 'Willow Bend, KS' },
  { id: 'kingsport', name: 'Kingsport College', short: 'KGS', division: 2, prestige: 4, colors: ['#1d4ed8', '#ffd43b'], arena: 'Kingsport Arena', city: 'Kingsport, TN' },
  { id: 'oakridge', name: 'Oakridge University', short: 'OKR', division: 2, prestige: 2, colors: ['#7f5539', '#f3e3c8'], arena: 'Oakridge Gym', city: 'Oakridge, MO' },
  { id: 'fairmont', name: 'Fairmont State', short: 'FRM', division: 2, prestige: 3, colors: ['#1c7ed6', '#ffd43b'], arena: 'Fairmont Fieldhouse', city: 'Fairmont, WV' },
  { id: 'riverside', name: 'Riverside College', short: 'RVS', division: 2, prestige: 1, colors: ['#c92a2a', '#161616'], arena: 'Riverside Arena', city: 'Riverside, IL' },

  // ---------------------------------------------------------- Division III
  { id: 'briarwood', name: 'Briarwood College', short: 'BRW', division: 3, prestige: 2, colors: ['#2d6a4f', '#f3e3c8'], arena: 'Briarwood Gym', city: 'Briarwood, NH' },
  { id: 'millbrook', name: 'Millbrook College', short: 'MLB', division: 3, prestige: 1, colors: ['#1d3557', '#f5f5f5'], arena: 'Millbrook Hall', city: 'Millbrook, DE' },
  { id: 'quarrylake', name: 'Quarry Lake College', short: 'QLC', division: 3, prestige: 2, colors: ['#0f8b8d', '#ff922b'], arena: 'Quarry Lake Gym', city: 'Quarry Lake, MN' },
  { id: 'hartfield', name: 'Hartfield College', short: 'HRT', division: 3, prestige: 1, colors: ['#800f2f', '#f5f5f5'], arena: 'Hartfield Fieldhouse', city: 'Hartfield, AL' },
  { id: 'alder', name: 'Alder University', short: 'ALD', division: 3, prestige: 3, colors: ['#2b8a3e', '#ffd43b'], arena: 'Alder Arena', city: 'Alder, ID' },
  { id: 'copperhill', name: 'Copper Hill College', short: 'CPH', division: 3, prestige: 1, colors: ['#b45309', '#161616'], arena: 'Copper Hill Gym', city: 'Copper Hill, MT' },
  { id: 'westbrook', name: 'Westbrook College', short: 'WBC', division: 3, prestige: 2, colors: ['#1c7ed6', '#f3e3c8'], arena: 'Westbrook Hall', city: 'Westbrook, CT' },
  { id: 'pinecrest', name: 'Pinecrest College', short: 'PNC', division: 3, prestige: 1, colors: ['#40916c', '#ff922b'], arena: 'Pinecrest Gymnasium', city: 'Pinecrest, UT' },
  { id: 'sandpiper', name: 'Sandpiper College', short: 'SND', division: 3, prestige: 1, colors: ['#2a9d8f', '#1d3557'], arena: 'Sandpiper Arena', city: 'Sandpiper, FL' },
  { id: 'rockford', name: 'Rockford College', short: 'RCK', division: 3, prestige: 2, colors: ['#c92a2a', '#f3e3c8'], arena: 'Rockford Fieldhouse', city: 'Rockford, NE' },
  { id: 'elmwood', name: 'Elmwood College', short: 'ELM', division: 3, prestige: 1, colors: ['#6a4c93', '#ffd43b'], arena: 'Elmwood Gym', city: 'Elmwood, NM' },
  { id: 'clearwater', name: 'Clearwater College', short: 'CLW', division: 3, prestige: 3, colors: ['#4dabf7', '#0b2545'], arena: 'Clearwater Arena', city: 'Clearwater, SC' }
];

export const TEAM_BY_ID = Object.fromEntries(TEAMS.map((t) => [t.id, t]));

export function teamsByDivision(division) {
  return TEAMS.filter((t) => t.division === division);
}
