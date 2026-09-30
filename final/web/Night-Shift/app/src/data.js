// Static/simulated operational data for the NIGHT SHIFT interface.

const buildingStatus = {
  name: 'BUILDING A',
  systems: {
    POWER: 'ONLINE',
    NETWORK: 'ONLINE',
    SECURITY: 'ONLINE',
    CAMERAS: 'ONLINE',
  },
  floors: [
    {
      floor: 1,
      rooms: [
        { name: 'Lobby', status: 'NORMAL' },
        { name: 'Reception', status: 'NORMAL' },
        { name: 'Loading Bay', status: 'NORMAL' },
      ],
    },
    {
      floor: 2,
      rooms: [
        { name: 'Office', status: 'NORMAL' },
        { name: 'Archive', status: 'NORMAL' },
        { name: 'Server Room', status: 'RESTRICTED' },
      ],
    },
    {
      floor: 3,
      rooms: [
        { name: 'Research', status: 'RESTRICTED' },
        { name: 'Restricted Area', status: 'RESTRICTED' },
      ],
    },
  ],
  recentActivity: [
    { time: '23:41:08', event: 'camera-03 connected' },
    { time: '23:41:13', event: 'employee-17 authenticated at Lobby' },
    { time: '23:42:01', event: 'maintenance request #8821 filed' },
    { time: '23:43:11', event: 'camera-07 disconnected' },
    { time: '23:47:52', event: 'HVAC cycle completed - Floor 2' },
  ],
};

// Publicly exposed cameras. Note that camera/node 99 is intentionally
// NOT listed here - it must never appear through the normal HTTP
// interface.
const cameras = [
  { id: 1, location: 'Lobby - Main Entrance' },
  { id: 2, location: 'Reception Desk' },
  { id: 3, location: 'Loading Bay' },
  { id: 4, location: 'Floor 2 Corridor' },
  { id: 5, location: 'Server Room Entrance' },
  { id: 6, location: 'Floor 3 Stairwell' },
];

const doors = [
  { name: 'Lobby', status: 'UNLOCKED' },
  { name: 'Reception', status: 'UNLOCKED' },
  { name: 'Archive', status: 'LOCKED' },
  { name: 'Server Room', status: 'LOCKED' },
  { name: 'Research Lab', status: 'LOCKED' },
  { name: 'Maintenance', status: 'LOCKED' },
];

const logs = [
  { time: '23:38:44', line: 'system boot sequence complete' },
  { time: '23:39:02', line: 'camera-01 connected' },
  { time: '23:39:02', line: 'camera-02 connected' },
  { time: '23:39:03', line: 'camera-03 connected' },
  { time: '23:39:03', line: 'camera-04 connected' },
  { time: '23:39:04', line: 'camera-05 connected' },
  { time: '23:39:04', line: 'camera-06 connected' },
  { time: '23:41:13', line: 'employee-17 authenticated' },
  { time: '23:42:01', line: 'maintenance request #8821 opened - HVAC Floor 2' },
  { time: '23:43:11', line: 'camera-07 disconnected' },
  { time: '23:45:30', line: 'node MT-99 registered on telemetry bus (maintenance subsystem)' },
  { time: '23:46:02', line: 'access-control heartbeat OK' },
  { time: '23:51:19', line: 'node MT-99 heartbeat missed x2' },
  { time: '23:52:47', line: 'camera-03 disconnected' },
  { time: '23:52:51', line: 'camera-03 connected' },
  { time: '23:58:02', line: 'node MT-99 heartbeat timeout - status DEGRADED' },
  { time: '00:03:15', line: 'employee-04 authenticated' },
  { time: '00:11:40', line: 'archive door sensor self-test OK' },
];

module.exports = { buildingStatus, cameras, doors, logs };
