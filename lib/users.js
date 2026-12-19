// Hardcoded directory (the brief allows hardcoded users; no auth system needed).
// Safe to import on the client: contains no passwords.

export const MANAGER = {
  id: 'mgr-01',
  username: 'manager',
  name: 'Ananya Rao',
  role: 'manager',
  title: 'Operations Manager',
};

const raw = [
  ['Rahul Sharma', 'Cold Storage Supervisor'],
  ['Priya Nair', 'Logistics Coordinator'],
  ['Arjun Mehta', 'Refrigeration Technician'],
  ['Sneha Kulkarni', 'Quality Inspector'],
  ['Vikram Singh', 'Fleet Dispatcher'],
  ['Kavya Iyer', 'Inventory Analyst'],
  ['Rohan Das', 'Warehouse Associate'],
  ['Meera Joshi', 'Customer Success Executive'],
  ['Aditya Verma', 'Maintenance Engineer'],
  ['Pooja Reddy', 'Compliance Officer'],
  ['Karan Malhotra', 'Route Planner'],
  ['Neha Gupta', 'Procurement Executive'],
  ['Siddharth Rao', 'Reefer Truck Coordinator'],
  ['Ishita Banerjee', 'Data Entry Specialist'],
  ['Manish Yadav', 'Loading Bay Lead'],
  ['Divya Menon', 'HR Associate'],
  ['Amit Chauhan', 'Temperature Monitoring Analyst'],
  ['Ritika Saxena', 'Billing Executive'],
  ['Nikhil Pillai', 'Safety Officer'],
  ['Ananya Bose', 'Operations Trainee'],
];

export const EMPLOYEES = raw.map(([name, title], i) => {
  const n = String(i + 1).padStart(2, '0');
  return { id: `emp-${n}`, username: `emp${n}`, name, title, role: 'employee' };
});

export const ALL_USERS = [MANAGER, ...EMPLOYEES];

export function findUserById(id) {
  return ALL_USERS.find((u) => u.id === id) || null;
}

export function findUserByUsername(username) {
  const u = String(username || '').trim().toLowerCase();
  return ALL_USERS.find((x) => x.username === u) || null;
}

export const DIMENSIONS = [
  { key: 'output_quality', label: 'Output Quality' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'teamwork', label: 'Teamwork' },
];
