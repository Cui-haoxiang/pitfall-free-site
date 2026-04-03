import { useEffect, useMemo, useState } from 'react';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

const RESULT_TEXT = {
  0: '进行中',
  1: '通过',
  2: '驳回',
  3: '平票'
};

function shortAddress(address) {
  if (!address) return '未连接钱包';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function formatTime(timestamp) {
  return new Date(Number(timestamp) * 1000).toLocaleString('zh-CN', { hour12: false });
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || '请求失败');
  }

  return data;
}

export default function App() {
  const [topics, setTopics] = useState([]);
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState('准备就绪');
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    company: '',
    summary: '',
    evidenceUrl: '',
    riskTags: '',
    deadlineHours: 48
  });

  const voterId = useMemo(() => {
    const key = 'pitfall_voter_id';
    const found = localStorage.getItem(key);
    if (found) return found;
    const generated = globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : String(Date.now());
    localStorage.setItem(key, generated);
    return generated;
  }, []);

  useEffect(() => {
    loadReports();
    loadTopics();
  }, []);

  async function loadReports() {
    try {
      const data = await fetchJson(`${BACKEND_URL}/api/reports`);
      setReports(data.reports || []);
    } catch (error) {
      setStatus(`加载报告失败: ${error.message}`);
    }
  }

  async function loadTopics() {
    try {
      setLoadingTopics(true);
      const data = await fetchJson(`${BACKEND_URL}/api/topics`);
      setTopics(data.topics || []);
    } catch (error) {
      setStatus(`加载议题失败: ${error.message}`);
    } finally {
      setLoadingTopics(false);
    }
  }

  async function onSubmitReport(event) {
    event.preventDefault();

    if (!form.title || !form.company || !form.summary) {
      setStatus('请填写标题、公司名、情况描述');
      return;
    }

    try {
      setSubmitting(true);
      setStatus('提交报告中...');

      const payload = {
        title: form.title,
        company: form.company,
        summary: form.summary,
        evidenceUrl: form.evidenceUrl,
        riskTags: form.riskTags
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        deadlineHours: Number(form.deadlineHours || 48)
      };

      await fetchJson(`${BACKEND_URL}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      await loadReports();
      await loadTopics();

      setForm({
        title: '',
        company: '',
        summary: '',
        evidenceUrl: '',
        riskTags: '',
        deadlineHours: 48
      });

      setStatus('已发布，投票已创建');
    } catch (error) {
      setStatus(`提交失败: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function vote(topicId, support) {
    try {
      setStatus('投票提交中...');
      await fetchJson(`${BACKEND_URL}/api/topics/${topicId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ support, voterId })
      });
      await loadTopics();
      setStatus('投票成功');
    } catch (error) {
      setStatus(`投票失败: ${error.message}`);
    }
  }

  async function finalize(topicId) {
    try {
      setStatus('结算中...');
      await fetchJson(`${BACKEND_URL}/api/topics/${topicId}/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      await loadTopics();
      setStatus('结算完成');
    } catch (error) {
      setStatus(`结算失败: ${error.message}`);
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <p className="tag">避坑公示板</p>
        <h1>公开投票，减少踩坑</h1>
        <p>
          完全免费模式：不需要钱包，打开网页就能发报告、投票和结算，适合先快速分享给朋友试用。
        </p>
        <div className="hero-actions">
          <button className="btn" onClick={loadTopics}>
            刷新数据
          </button>
          <span className="btn btn-primary">访客ID: {shortAddress(voterId)}</span>
        </div>
        <p className="status">状态: {status}</p>
      </header>

      <main className="grid">
        <section className="card">
          <h2>发布避坑报告</h2>
          <form className="form" onSubmit={onSubmitReport}>
            <input
              placeholder="标题，例如：疑似虚假返佣"
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            />
            <input
              placeholder="公司/项目名称"
              value={form.company}
              onChange={(event) => setForm((prev) => ({ ...prev, company: event.target.value }))}
            />
            <textarea
              placeholder="具体情况描述（时间线、证据、对话摘要）"
              value={form.summary}
              onChange={(event) => setForm((prev) => ({ ...prev, summary: event.target.value }))}
              rows={5}
            />
            <input
              placeholder="证据链接（可选）"
              value={form.evidenceUrl}
              onChange={(event) => setForm((prev) => ({ ...prev, evidenceUrl: event.target.value }))}
            />
            <input
              placeholder="风险标签，逗号分隔（可选）"
              value={form.riskTags}
              onChange={(event) => setForm((prev) => ({ ...prev, riskTags: event.target.value }))}
            />
            <label>
              投票时长（小时）
              <input
                type="number"
                min="1"
                max="720"
                value={form.deadlineHours}
                onChange={(event) => setForm((prev) => ({ ...prev, deadlineHours: event.target.value }))}
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? '提交中...' : '发布并上链'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2>投票大厅</h2>
          {loadingTopics && <p>数据加载中...</p>}
          <div className="topic-list">
            {topics.map((topic) => {
              const ended = Date.now() / 1000 >= topic.deadline;
              return (
                <article key={topic.id} className="topic-item">
                  <h3>#{topic.id} {topic.title}</h3>
                  <p>公司: {topic.company}</p>
                  <p>支持 {topic.supportVotes} | 反对 {topic.opposeVotes}</p>
                  <p>截止: {formatTime(topic.deadline)}</p>
                  <p>状态: {topic.finalized ? RESULT_TEXT[topic.result] : ended ? '待结算' : '投票中'}</p>
                  <p className="hash">哈希: {topic.reportHash}</p>
                  <div className="actions">
                    <button className="btn" onClick={() => vote(topic.id, true)} disabled={ended || topic.finalized}>
                      支持曝光
                    </button>
                    <button className="btn" onClick={() => vote(topic.id, false)} disabled={ended || topic.finalized}>
                      反对曝光
                    </button>
                    <button className="btn" onClick={() => finalize(topic.id)} disabled={!ended || topic.finalized}>
                      结算
                    </button>
                  </div>
                </article>
              );
            })}
            {topics.length === 0 && <p>暂无链上议题</p>}
          </div>
        </section>

        <section className="card wide">
          <h2>最新避坑报告墙</h2>
          <div className="report-list">
            {reports.map((report) => (
              <article key={report.id} className="report-item">
                <h3>{report.title}</h3>
                <p className="company">{report.company}</p>
                <p>{report.summary}</p>
                <p>发布: {new Date(report.createdAt).toLocaleString('zh-CN', { hour12: false })}</p>
                <p>报告哈希: {report.reportHash}</p>
                <p>链上议题ID: {report.topicId === null ? '未上链' : report.topicId}</p>
                {report.evidenceUrl && (
                  <p>
                    证据链接: <a href={report.evidenceUrl} target="_blank" rel="noreferrer">{report.evidenceUrl}</a>
                  </p>
                )}
              </article>
            ))}
            {reports.length === 0 && <p>暂时没有报告</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
