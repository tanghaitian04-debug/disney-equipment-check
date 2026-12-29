import React, { useState, useEffect, useRef, useCallback } from 'react';
import { apiListNotices, apiPostNotice, apiAckNotice, apiReplyNotice, apiDeleteNotice } from './cloud.mjs';

function fmtTime(ts: number) {
  const t = new Date(ts + 8 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCMonth() + 1}月${t.getUTCDate()}日 ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`;
}

export function NoticeApp({ session, notify, onBadge }: { session: any; notify: (m: string) => void; onBadge: (n: number) => void }) {
  const [notices, setNotices] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [replyFor, setReplyFor] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (!session || loading.current) return;
    loading.current = true;
    const list = await apiListNotices(localStorage);
    loading.current = false;
    if (!list) { setLoaded(true); return; }
    const me = session.username;
    const mapped = list.map((n: any) => {
      const acks = Object.values(n.acks || {}) as any[];
      return {
        id: n.id, text: n.text, authorName: n.authorName || n.author,
        timeText: fmtTime(n.createdAt), mine: n.author === me,
        canDelete: n.author === me || session.role === 'manager',
        myState: (n.acks && n.acks[me] && n.acks[me].state) || '',
        received: acks.filter(a => a.state === 'received').map(a => a.name),
        done: acks.filter(a => a.state === 'done').map(a => a.name),
        replies: (n.replies || []).map((r: any) => ({ name: r.name, text: r.text, timeText: fmtTime(r.at) })),
      };
    });
    setNotices(mapped);
    setLoaded(true);
    onBadge(mapped.filter((n: any) => !n.myState && !n.mine).length);
  }, [session, onBadge]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  if (!session) {
    return (
      <div className="gatecard">
        <div className="g-title">登录后查看通知</div>
        <div className="g-body">团队通知仅对登录的同事开放，请先到「我的」用自己的账号登录。</div>
      </div>
    );
  }

  const post = async () => {
    const text = draft.trim();
    if (!text || posting) return;
    setPosting(true);
    try {
      await apiPostNotice(localStorage, text);
      setDraft(''); notify('通知已发布'); load();
    } catch { notify('发布失败，稍后再试'); }
    setPosting(false);
  };
  const ack = async (id: string, state: string) => {
    try { await apiAckNotice(localStorage, id, state); load(); }
    catch { notify('操作失败，稍后再试'); }
  };
  const sendReply = async (id: string) => {
    const text = replyDraft.trim();
    if (!text) return;
    try {
      await apiReplyNotice(localStorage, id, text);
      setReplyFor(''); setReplyDraft(''); load();
    } catch { notify('回复失败，稍后再试'); }
  };
  const remove = async (id: string) => {
    if (!confirm('删除这条通知？删除后所有同事都看不到了。')) return;
    try { await apiDeleteNotice(localStorage, id); load(); }
    catch { notify('删除失败，稍后再试'); }
  };

  return (
    <>
      <div className="card postcard">
        <textarea className="post-input" value={draft} onChange={e => setDraft(e.target.value)}
          placeholder="写一条通知，发给全班同事…" maxLength={500} rows={3} />
        <button className="btn-gold post-btn" disabled={posting || !draft.trim()} onClick={post}>{posting ? '发布中…' : '发布通知'}</button>
      </div>
      {loaded && !notices.length && <div className="empty">暂无通知</div>}
      {notices.map(n => (
        <div key={n.id} className="card notice">
          <div className="n-head">
            <span className="n-author">{n.authorName}</span>
            <span className="n-time">{n.timeText}</span>
            {n.canDelete && <button className="n-del" onClick={() => remove(n.id)}>删除</button>}
          </div>
          <div className="n-text">{n.text}</div>
          {(n.received.length > 0 || n.done.length > 0) && (
            <div className="n-status">
              {n.received.map((name: string) => (
                <span key={'r' + name} className="chip recv"><span className="dot" />{name} 收到</span>
              ))}
              {n.done.map((name: string) => (
                <span key={'d' + name} className="chip done"><span className="check">✓</span>{name} 已完成</span>
              ))}
            </div>
          )}
          {n.replies.length > 0 && (
            <div className="n-replies">
              {n.replies.map((r: any, i: number) => (
                <div key={i} className="reply">
                  <span className="r-name">{r.name}</span>
                  <span className="r-text">{r.text}</span>
                  <span className="r-time">{r.timeText}</span>
                </div>
              ))}
            </div>
          )}
          <div className="n-actions">
            <button className={'act' + (n.myState === 'received' ? ' on-recv' : '')} onClick={() => ack(n.id, 'received')}>● 收到</button>
            <button className={'act' + (n.myState === 'done' ? ' on-done' : '')} onClick={() => ack(n.id, 'done')}>✓ 已完成</button>
            <button className="act" onClick={() => { setReplyFor(replyFor === n.id ? '' : n.id); setReplyDraft(''); }}>回复</button>
          </div>
          {replyFor === n.id && (
            <div className="replybox">
              <input className="mine-input reply-input" value={replyDraft} onChange={e => setReplyDraft(e.target.value)}
                placeholder="写回复…" onKeyDown={e => { if (e.key === 'Enter') sendReply(n.id); }} />
              <button className="btn-gold reply-send" onClick={() => sendReply(n.id)}>发送</button>
            </div>
          )}
        </div>
      ))}
    </>
  );
}
