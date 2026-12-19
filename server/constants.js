export const CATEGORY_CONFIG = {
  Garbage: {
    label: 'Garbage',
    department: 'GHMC Sanitation',
  },
  Pothole: {
    label: 'Pothole',
    department: 'GHMC Roads',
  },
  'Water Leakage': {
    label: 'Water Leakage',
    department: 'HMWSSB Water Board',
  },
  Streetlight: {
    label: 'Streetlight',
    department: 'Street Lighting Dept',
  },
  Other: {
    label: 'Other',
    department: 'GHMC General Desk',
  },
};

export const VALID_CATEGORIES = Object.keys(CATEGORY_CONFIG);
export const VALID_SEVERITIES = ['High', 'Medium', 'Low'];
export const VALID_STATUSES = ['Pending', 'In Progress', 'Resolved'];

export const HYDERABAD_AREAS = [
  { name: 'Hitech City', label: 'Hitech City, Hyderabad', coords: [17.4435, 78.3772] },
  { name: 'Gachibowli', label: 'Gachibowli, Hyderabad', coords: [17.4401, 78.3489] },
  { name: 'Madhapur', label: 'Madhapur, Hyderabad', coords: [17.4486, 78.3908] },
  { name: 'Banjara Hills', label: 'Banjara Hills, Hyderabad', coords: [17.4156, 78.4347] },
  { name: 'Charminar', label: 'Charminar, Hyderabad', coords: [17.3616, 78.4747] },
  { name: 'Secunderabad', label: 'Secunderabad, Hyderabad', coords: [17.4399, 78.4983] },
  { name: 'Kukatpally', label: 'Kukatpally, Hyderabad', coords: [17.4948, 78.3996] },
  { name: 'LB Nagar', label: 'LB Nagar, Hyderabad', coords: [17.3457, 78.5522] },
  { name: 'Jubilee Hills', label: 'Jubilee Hills, Hyderabad', coords: [17.4326, 78.4071] },
  { name: 'Kondapur', label: 'Kondapur, Hyderabad', coords: [17.4622, 78.3568] },
  { name: 'Ameerpet', label: 'Ameerpet, Hyderabad', coords: [17.4375, 78.4482] },
  { name: 'Begumpet', label: 'Begumpet, Hyderabad', coords: [17.4447, 78.4664] },
];

export function buildSeedReports(now = Date.now()) {
  const minsAgo = (m) => now - m * 60 * 1000;
  const hoursAgo = (h) => now - h * 60 * 60 * 1000;
  const daysAgo = (d) => now - d * 24 * 60 * 60 * 1000;

  return [
    {
      id: 'FMH-2040',
      seqNum: 2040,
      category: 'Pothole',
      severity: 'High',
      status: 'Pending',
      area: 'Hitech City',
      location: 'Cyber Towers Junction, Hitech City',
      lat: 17.4484,
      lng: 78.3806,
      description:
        'Deep water-filled crater across the left commuter lane causing sudden braking near Cyber Towers.',
      department: 'GHMC Roads',
      thumbnail:
        'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: minsAgo(18),
    },
    {
      id: 'FMH-2039',
      seqNum: 2039,
      category: 'Garbage',
      severity: 'High',
      status: 'In Progress',
      area: 'Madhapur',
      location: 'Ayyappa Society Main Rd, Madhapur',
      lat: 17.4508,
      lng: 78.3932,
      description:
        'Uncollected mixed municipal waste overflowing onto the carriageway beside residential flats.',
      department: 'GHMC Sanitation',
      thumbnail:
        'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: minsAgo(52),
    },
    {
      id: 'FMH-2038',
      seqNum: 2038,
      category: 'Water Leakage',
      severity: 'High',
      status: 'Pending',
      area: 'Banjara Hills',
      location: 'Road No. 12, Banjara Hills',
      lat: 17.4126,
      lng: 78.4368,
      description:
        'Continuous clean-water discharge from a damaged underground distribution joint flooding the curb.',
      department: 'HMWSSB Water Board',
      thumbnail:
        'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: hoursAgo(2),
    },
    {
      id: 'FMH-2037',
      seqNum: 2037,
      category: 'Streetlight',
      severity: 'Medium',
      status: 'Pending',
      area: 'Gachibowli',
      location: 'DLF Cyber City Rd, Gachibowli',
      lat: 17.4461,
      lng: 78.3543,
      description:
        'Two consecutive LED luminaires flickering and off along a high-footfall IT corridor crosswalk.',
      department: 'Street Lighting Dept',
      thumbnail:
        'https://images.unsplash.com/photo-1513828583688-c52646db42da?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: hoursAgo(5),
    },
    {
      id: 'FMH-2036',
      seqNum: 2036,
      category: 'Pothole',
      severity: 'Medium',
      status: 'In Progress',
      area: 'Charminar',
      location: 'Laad Bazaar Approach, Charminar',
      lat: 17.3622,
      lng: 78.4731,
      description:
        'Sunken cobblestone and asphalt patch creating a hazard for two-wheelers and auto-rickshaws.',
      department: 'GHMC Roads',
      thumbnail:
        'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: hoursAgo(9),
    },
    {
      id: 'FMH-2035',
      seqNum: 2035,
      category: 'Garbage',
      severity: 'Medium',
      status: 'Resolved',
      area: 'Secunderabad',
      location: 'Paradise Circle East, Secunderabad',
      lat: 17.4416,
      lng: 78.4961,
      description:
        'Accumulated market vegetable waste near the transit stop; cleared and sanitized by ward crew.',
      department: 'GHMC Sanitation',
      thumbnail:
        'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(1),
    },
    {
      id: 'FMH-2034',
      seqNum: 2034,
      category: 'Water Leakage',
      severity: 'High',
      status: 'In Progress',
      area: 'Kukatpally',
      location: 'KPHB Phase 3, Kukatpally',
      lat: 17.4926,
      lng: 78.3974,
      description:
        'Burst feeder pipe leaking potable water across the service road since early morning.',
      department: 'HMWSSB Water Board',
      thumbnail:
        'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(1) - hoursAgo(3),
    },
    {
      id: 'FMH-2033',
      seqNum: 2033,
      category: 'Streetlight',
      severity: 'High',
      status: 'Pending',
      area: 'LB Nagar',
      location: 'Sagar Ring Road, LB Nagar',
      lat: 17.3457,
      lng: 78.5522,
      description:
        'Complete blackout across four highway-adjacent poles near the pedestrian underpass.',
      department: 'Street Lighting Dept',
      thumbnail:
        'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(2),
    },
    {
      id: 'FMH-2032',
      seqNum: 2032,
      category: 'Pothole',
      severity: 'Low',
      status: 'Resolved',
      area: 'Hitech City',
      location: 'Mindspace Gate 2, Hitech City',
      lat: 17.4408,
      lng: 78.3789,
      description:
        'Surface raveling and shallow depression near speed breaker; cold-mix asphalt patch completed.',
      department: 'GHMC Roads',
      thumbnail:
        'https://images.unsplash.com/photo-1590496793907-4e921c848636?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(2) - hoursAgo(4),
    },
    {
      id: 'FMH-2031',
      seqNum: 2031,
      category: 'Garbage',
      severity: 'Low',
      status: 'Resolved',
      area: 'Gachibowli',
      location: 'Indira Nagar Cross, Gachibowli',
      lat: 17.4369,
      lng: 78.3522,
      description:
        'Discarded construction debris bags stacked along the corner curb; lifted by tipper unit.',
      department: 'GHMC Sanitation',
      thumbnail:
        'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(3),
    },
    {
      id: 'FMH-2030',
      seqNum: 2030,
      category: 'Water Leakage',
      severity: 'Medium',
      status: 'Resolved',
      area: 'Madhapur',
      location: 'Image Hospital Lane, Madhapur',
      lat: 17.4462,
      lng: 78.3879,
      description:
        'Slow valve-box seepage causing persistent algae slick on the residential side street.',
      department: 'HMWSSB Water Board',
      thumbnail:
        'https://images.unsplash.com/photo-1527482797697-8795b05a13fe?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(3) - hoursAgo(5),
    },
    {
      id: 'FMH-2029',
      seqNum: 2029,
      category: 'Streetlight',
      severity: 'Low',
      status: 'Resolved',
      area: 'Banjara Hills',
      location: 'KBR Park Perimeter, Banjara Hills',
      lat: 17.4201,
      lng: 78.4295,
      description:
        'Damaged timer relay on a single walkway pole near the morning jogger entrance.',
      department: 'Street Lighting Dept',
      thumbnail:
        'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(4),
    },
    {
      id: 'FMH-2028',
      seqNum: 2028,
      category: 'Garbage',
      severity: 'High',
      status: 'Pending',
      area: 'Charminar',
      location: 'Patthergatti Market, Charminar',
      lat: 17.3651,
      lng: 78.4768,
      description:
        'Blocked roadside stormwater grate covered by plastic packaging and dry commercial waste.',
      department: 'GHMC Sanitation',
      thumbnail:
        'https://images.unsplash.com/photo-1558640476-437a2b9438a2?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(5),
    },
    {
      id: 'FMH-2027',
      seqNum: 2027,
      category: 'Pothole',
      severity: 'High',
      status: 'In Progress',
      area: 'Secunderabad',
      location: 'Clock Tower Rd, Secunderabad',
      lat: 17.4378,
      lng: 78.5015,
      description:
        'Exposed aggregate trench cut across two lanes following utility cabling work.',
      department: 'GHMC Roads',
      thumbnail:
        'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(5) - hoursAgo(2),
    },
    {
      id: 'FMH-2026',
      seqNum: 2026,
      category: 'Water Leakage',
      severity: 'Low',
      status: 'Resolved',
      area: 'Kukatpally',
      location: 'JNTU Metro Feeder Rd, Kukatpally',
      lat: 17.4979,
      lng: 78.4021,
      description:
        'Minor meter-chamber overflow fixed after gasket replacement by ward maintenance team.',
      department: 'HMWSSB Water Board',
      thumbnail:
        'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=600&q=80',
      note: '',
      analysisSource: 'seed',
      createdAt: daysAgo(6),
    },
  ];
}
