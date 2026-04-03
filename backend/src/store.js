import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const REPORT_FILE = path.join(DATA_DIR, 'reports.json');

const defaultState = {
  reports: []
};

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });

  try {
    await fs.access(REPORT_FILE);
  } catch {
    await fs.writeFile(REPORT_FILE, JSON.stringify(defaultState, null, 2), 'utf-8');
  }
}

export async function readReports() {
  await ensureStore();
  const raw = await fs.readFile(REPORT_FILE, 'utf-8');
  const data = JSON.parse(raw);
  return data.reports || [];
}

export async function writeReports(reports) {
  await ensureStore();
  await fs.writeFile(REPORT_FILE, JSON.stringify({ reports }, null, 2), 'utf-8');
}
