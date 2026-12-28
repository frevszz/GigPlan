export type GigJob = {
  client: string;
  name: string;
  status: string;
  price: string;
  deadlineOffset: number;
  deadlineDate?: string;
  inProgress?: boolean;
  note?: string;
  conflict?: boolean;
  nextBlock?: boolean;
  addCalendarBlocks?: boolean;
};

export const activeJobs: GigJob[] = [
  {
    client: "Kopi Senja",
    name: "Landing page Kopi Senja",
    status: "Perencanaan",
    price: "Rp840.000–Rp1.050.000",
    deadlineOffset: 10,
    conflict: true,
  },
  {
    client: "BEM Fakultas Ilmu Komputer",
    name: "Poster event kampus",
    status: "Perencanaan",
    price: "Rp400.000–Rp500.000",
    deadlineOffset: 9,
    note: "Menunggu balasan klien",
  },
  {
    client: "Batik Laras",
    name: "Redesign katalog UMKM",
    status: "Sedang dikerjakan",
    price: "Rp1.250.000",
    deadlineOffset: 5,
    inProgress: true,
    nextBlock: true,
  },
  {
    client: "CV Sinar Abadi",
    name: "Company profile CV Sinar Abadi",
    status: "Perencanaan",
    price: "Rp1.400.000–Rp1.750.000",
    deadlineOffset: 17,
    note: "Brief belum diproses",
  },
];

export const completedJobs: GigJob[] = [
  {
    client: "Kawan Rasa",
    name: "Desain menu digital",
    status: "Selesai",
    price: "Rp700.000",
    deadlineOffset: -3,
    note: "Pekerjaan selesai",
  },
  {
    client: "Studio Awan",
    name: "Identitas visual",
    status: "Selesai",
    price: "Rp950.000",
    deadlineOffset: -10,
    note: "Pekerjaan selesai",
  },
];
