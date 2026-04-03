import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { readReports, writeReports } from './store.js';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');

const PORT = Number(process.env.PORT || 3001);
const ORIGIN = process.env.ALLOWED_ORIGIN || '*';

app.use(cors({ origin: ORIGIN === '*' ? true : ORIGIN }));
app.use(express.json());

function hashReport(report) {
  const canonical = JSON.stringify({
    company: report.company,
    title: report.title,
    summary: report.summary,
    evidenceUrl: report.evidenceUrl,
    riskTags: report.riskTags,
    createdAt: report.createdAt
  });
  return `0x${crypto.createHash('sha256').update(canonical).digest('hex')}`;
}

function normalizeReport(report, fallbackTopicId) {
  const createdAt = report.createdAt || new Date().toISOString();
  const deadlineAt =
    report.deadlineAt || new Date(new Date(createdAt).getTime() + 48 * 3600 * 1000).toISOString();

  return {
    ...report,
    createdAt,
    deadlineAt,
    topicId: report.topicId ?? fallbackTopicId,
    anchorTxHash: report.anchorTxHash || 'offchain',
    supportVotes: Number(report.supportVotes || 0),
    opposeVotes: Number(report.opposeVotes || 0),
    finalized: Boolean(report.finalized),
    result: Number(report.result || 0),
    voters: Array.isArray(report.voters) ? report.voters : []
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'avoid-pitfall-backend' });
});

app.get('/api/reports', async (_req, res) => {
  const raw = await readReports();
  const reports = raw.map((item, index) => normalizeReport(item, index));
  res.json({ reports: reports.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) });
});

app.get('/api/topics', async (_req, res) => {
  const raw = await readReports();
  const reports = raw.map((item, index) => normalizeReport(item, index));
  const topics = reports
    .filter((item) => item.topicId !== null)
    .map((item) => ({
      id: item.topicId,
      creator: 'offchain',
      title: item.title,
      company: item.company,
      reportHash: item.reportHash,
      deadline: Math.floor(new Date(item.deadlineAt).getTime() / 1000),
      supportVotes: item.supportVotes,
      opposeVotes: item.opposeVotes,
      finalized: item.finalized,
      result: item.result
    }))
    .sort((a, b) => b.id - a.id);

  res.json({ topics });
});

app.post('/api/reports', async (req, res) => {
  const {
    title,
    company,
    summary,
    evidenceUrl = '',
    riskTags = [],
    authorName = '匿名用户',
    deadlineHours = 48
  } = req.body || {};

  if (!title || !company || !summary) {
    return res.status(400).json({ error: 'title/company/summary 必填' });
  }

  const raw = await readReports();
  const reports = raw.map((item, index) => normalizeReport(item, index));
  const nextTopicId = reports.length ? Math.max(...reports.map((item) => Number(item.topicId || 0))) + 1 : 0;
  const createdAt = new Date();
  const deadlineAt = new Date(createdAt.getTime() + Number(deadlineHours) * 3600 * 1000);

  const report = {
    id: crypto.randomUUID(),
    title: String(title).trim(),
    company: String(company).trim(),
    summary: String(summary).trim(),
    evidenceUrl: String(evidenceUrl || '').trim(),
    riskTags: Array.isArray(riskTags) ? riskTags.map((tag) => String(tag).trim()).filter(Boolean) : [],
    authorName: String(authorName).trim() || '匿名用户',
    createdAt: createdAt.toISOString(),
    deadlineAt: deadlineAt.toISOString(),
    reportHash: '',
    topicId: nextTopicId,
    anchorTxHash: 'offchain',
    supportVotes: 0,
    opposeVotes: 0,
    finalized: false,
    result: 0,
    voters: []
  };

  report.reportHash = hashReport(report);

  reports.push(report);
  await writeReports(reports);

  return res.status(201).json({ report });
});

app.post('/api/topics/:topicId/vote', async (req, res) => {
  const topicId = Number(req.params.topicId);
  const support = Boolean(req.body?.support);
  const voterId = String(req.body?.voterId || '').trim();

  if (!voterId) {
    return res.status(400).json({ error: 'voterId 必填' });
  }

  const raw = await readReports();
  const reports = raw.map((item, index) => normalizeReport(item, index));
  const index = reports.findIndex((item) => Number(item.topicId) === topicId);

  if (index < 0) {
    return res.status(404).json({ error: '议题不存在' });
  }

  const report = reports[index];
  const now = Date.now();
  const deadline = new Date(report.deadlineAt).getTime();

  if (report.finalized || now >= deadline) {
    return res.status(409).json({ error: '投票已结束' });
  }
  if (report.voters.includes(voterId)) {
    return res.status(409).json({ error: '你已经投过票了' });
  }

  report.voters.push(voterId);
  if (support) report.supportVotes += 1;
  else report.opposeVotes += 1;

  reports[index] = report;
  await writeReports(reports);
  return res.json({ report });
});

app.post('/api/topics/:topicId/finalize', async (req, res) => {
  const topicId = Number(req.params.topicId);
  const raw = await readReports();
  const reports = raw.map((item, index) => normalizeReport(item, index));
  const index = reports.findIndex((item) => Number(item.topicId) === topicId);

  if (index < 0) {
    return res.status(404).json({ error: '议题不存在' });
  }

  const report = reports[index];
  const now = Date.now();
  const deadline = new Date(report.deadlineAt).getTime();

  if (report.finalized) {
    return res.status(409).json({ error: '已经结算' });
  }
  if (now < deadline) {
    return res.status(409).json({ error: '未到截止时间' });
  }

  report.finalized = true;
  if (report.supportVotes > report.opposeVotes) report.result = 1;
  else if (report.supportVotes < report.opposeVotes) report.result = 2;
  else report.result = 3;

  reports[index] = report;
  await writeReports(reports);
  return res.json({ report });
});

app.use(express.static(frontendDistDir));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  return res.sendFile(path.join(frontendDistDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
