import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from './store.jsx';
import { api } from './api.js';
import Icon from './Icon.jsx';
import { canAccessModeration } from './roles.js';
import { SKILLS, GAMES } from './data.js';
import './community.css';

/* =========================================================
   Phase 9 — Community, leaderboards, public profiles,
   privacy settings and moderation dashboard.
   ========================================================= */

const AVATARS = [
  { id: 'spark', icon: 'spark', label: 'Spark' },
  { id: 'brain', icon: 'brain', label: 'Brain' },
  { id: 'target', icon: 'target', label: 'Target' },
  { id: 'star', icon: 'star', label: 'Star' },
  { id: 'flame', icon: 'flame', label: 'Flame' },
  { id: 'leaf', icon: 'leaf', label: 'Leaf' },
  { id: 'mountain', icon: 'mountain', label: 'Mountain' },
  { id: 'wave', icon: 'wave', label: 'Wave' },
  { id: 'shield', icon: 'shield', label: 'Shield' },
  { id: 'heart', icon: 'heart', label: 'Heart' },
];
const AVATAR_MAP = Object.fromEntries(AVATARS.map((a) => [a.id, a]));

const REACTION_TYPES = [
  { id: 'like', icon: 'heart', label: 'Like' },
  { id: 'love', icon: 'spark', label: 'Love' },
  { id: 'clap', icon: 'clap', label: 'Clap' },
  { id: 'celebrate', icon: 'party', label: 'Celebrate' },
];

const REPORT_REASONS = [
  { id: 'spam', label: 'Spam or advertising' },
  { id: 'harassment', label: 'Harassment, bullying or threats' },
  { id: 'hate', label: 'Hate or discrimination' },
  { id: 'sexual', label: 'Explicit sexual content' },
  { id: 'violence', label: 'Violence or illegal activity' },
  { id: 'medical_misinformation', label: 'Misleading medical claims' },
  { id: 'impersonation', label: 'Impersonation' },
  { id: 'privacy', label: 'Shares private information' },
  { id: 'intellectual_property', label: 'Copyright or intellectual property' },
  { id: 'other', label: 'Something else' },
];
const REASON_LABEL = Object.fromEntries(REPORT_REASONS.map((r) => [r.id, r.label]));

const KIND_META = {
  text: { label: 'Post', icon: 'chat' },
  session: { label: 'Training result', icon: 'target' },
  achievement: { label: 'Milestone', icon: 'medal' },
  streak: { label: 'Streak', icon: 'flame' },
  rank: { label: 'Leaderboard', icon: 'trophy' },
};
const COMPOSER_TYPES = [
  { id: 'text', label: 'Text post', hint: 'Say hello, ask a question or share a tip.' },
  { id: 'session', label: 'Training result', hint: 'Share one completed exercise result.' },
  { id: 'achievement', label: 'Milestone', hint: 'Celebrate a real milestone you have earned.' },
  { id: 'streak', label: 'Streak', hint: 'Show your current training streak.' },
  { id: 'rank', label: 'Leaderboard rank', hint: 'Share your current opted-in rank.' },
];
const KIND_TO_COMPOSE = { session: 'session', rank: 'rank', achievement: 'achievement', milestone: 'achievement', streak: 'streak', text: 'text' };

const STATUS_LABEL = { open: 'Open', resolved: 'Resolved', dismissed: 'Dismissed', hidden: 'Under review', removed: 'Removed' };

function cx(...parts) { return parts.filter(Boolean).join(' '); }

function timeAgo(iso) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (sec < 45) return 'just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function shortDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function toDateInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function errText(res, fallback = 'Something went wrong. Try again.') {
  if (!res) return fallback;
  return (res.data && res.data.error) || fallback;
}

function errCode(res) { return res && res.data && res.data.code ? res.data.code : ''; }

function Movement({ value }) {
  if (value === null || value === undefined) return <span className="movement flat" title="No previous snapshot">—</span>;
  if (value === 0) return <span className="movement flat" title="No change">—</span>;
  const up = value > 0;
  return <span className={cx('movement', up ? 'up' : 'down')} title={up ? `Moved up ${value}` : `Moved down ${Math.abs(value)}`}>{up ? '▲' : '▼'} {Math.abs(value)}</span>;
}

function Avatar({ avatar, name, size = 'md' }) {
  const a = AVATAR_MAP[avatar] || AVATAR_MAP.spark;
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={cx('community-avatar', `avatar-size-${size}`, `avatar-tone-${a.id}`)} aria-hidden="true">
      <span className="community-avatar-glyph"><Icon name={a.icon || 'spark'} size={size === 'lg' ? 24 : size === 'sm' ? 14 : 18} /></span>
    </span>
  );
}

function Spinner({ label = 'Loading…' }) {
  return (
    <span className="community-spinner-wrap" role="status" aria-live="polite">
      <span className="community-spinner" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function Skeleton({ lines = 3 }) {
  return (
    <div className="community-skeleton" aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => <span key={i} className="community-skeleton-line" />)}
    </div>
  );
}

function ApiNotice({ code, error, onRetry }) {
  if (!code && !error) return null;
  if (code === 'age_confirmation_required') {
    return (
      <div className="notice community-gate" role="alert">
        <strong>Please confirm your age and accept the current policies first.</strong>
        <p className="small">Community and leaderboards are for adults aged 18 and older.</p>
        <Link className="btn primary sm" to="/age-confirmation">Confirm age and policies</Link>
      </div>
    );
  }
  if (code === 'community_suspended') {
    return (
      <div className="notice community-gate" role="alert">
        <strong>Your community posting access is restricted.</strong>
        <p className="small">You can still train and view progress. Contact support@wiastro.com to ask about this restriction or appeal it within 30 days.</p>
      </div>
    );
  }
  if (code === 'account_suspended') {
    return (
      <div className="notice community-gate" role="alert">
        <strong>This account is suspended.</strong>
        <p className="small">Email support@wiastro.com to appeal within 30 days.</p>
      </div>
    );
  }
  return (
    <div className="error community-error" role="alert">
      <span>{error || 'Something went wrong. Try again.'}</span>
      {onRetry && <button type="button" className="btn ghost sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}

function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null);
  const titleId = useRef('community-modal-' + Math.random().toString(36).slice(2, 8)).current;
  useEffect(() => {
    const prev = document.activeElement;
    const node = ref.current;
    if (node) {
      const first = node.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      const focusTarget = first || node;
      try { focusTarget.focus(); } catch (e) { /* ignore */ }
    }
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !node) return;
      const focusables = Array.from(node.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = oldOverflow;
      if (prev && typeof prev.focus === 'function') { try { prev.focus(); } catch (e) { /* ignore */ } }
    };
  }, [onClose]);
  return (
    <div className="community-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={cx('community-modal', wide && 'wide')} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} tabIndex={-1}>
        <div className="community-modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="community-icon-btn" onClick={onClose} aria-label="Close dialog">✕</button>
        </div>
        <div className="community-modal-body">{children}</div>
      </div>
    </div>
  );
}

function ReportDialog({ targetType, targetId, targetLabel, onClose, onDone }) {
  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const res = await api('/api/community/reports', { method: 'POST', body: { targetType, targetId, reason, details: details.trim() } });
    setBusy(false);
    if (!res.ok) { setError(errText(res, 'Could not send the report.')); return; }
    setNotice('Thanks. A moderator will review this report. You can track its status in Community settings.');
    if (onDone) onDone();
  };
  return (
    <Modal title={`Report ${targetLabel || 'content'}`} onClose={onClose}>
      {notice ? (
        <div className="community-stack">
          <div className="notice" role="status">{notice}</div>
          <div className="row gap wrap">
            <Link className="btn ghost sm" to="/app/community/settings" onClick={onClose}>View my reports</Link>
            <button type="button" className="btn primary sm" onClick={onClose}>Close</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="community-stack">
          <p className="muted small">Reports go to the moderation team. Reports are private from the person you report. False or abusive reports are not allowed.</p>
          <label className="field">
            <span>Reason</span>
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REPORT_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>What happened? (optional)</span>
            <textarea rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Add short details for the moderator." />
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <div className="row gap wrap">
            <button type="submit" className="btn primary sm" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
            <button type="button" className="btn ghost sm" onClick={onClose} disabled={busy}>Cancel</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function ShareCard({ kind, payload }) {
  const p = payload || {};
  const meta = KIND_META[kind] || KIND_META.text;
  if (kind === 'text') return null;
  return (
    <div className={cx('community-share-card', `share-${kind}`)}>
      <div className="share-brand">
        <span className="share-brand-mark" aria-hidden="true">✦</span>
        <span>WiAstro <em>MindTrainer</em></span>
        <span className="share-kind-pill">{meta.label}</span>
      </div>
      {kind === 'session' && (
        <div className="share-body">
          <div className="share-kicker">{p.skillName || p.skill || 'Training'} · Level {p.level ?? '—'}</div>
          <div className="share-title">{p.gameName || p.gameSlug || 'Training session'}</div>
          <div className="share-metrics">
            <div><b>{p.score ?? '—'}</b><span>score</span></div>
            <div><b>{p.accuracy !== undefined && p.accuracy !== null ? Math.round((Number(p.accuracy) || 0) * 100) + '%' : '—'}</b><span>accuracy</span></div>
            <div><b>{p.level ?? '—'}</b><span>level</span></div>
          </div>
          {p.date && <div className="share-date">{shortDate(p.date)}</div>}
        </div>
      )}
      {kind === 'achievement' && (
        <div className="share-body share-milestone">
          <div className="share-medal" aria-hidden="true"><Icon name="medal" size={30} /></div>
          <div>
            <div className="share-kicker">Milestone unlocked</div>
            <div className="share-title">{p.title || 'Training milestone'}</div>
            {p.detail && <p className="share-detail">{p.detail}</p>}
          </div>
        </div>
      )}
      {kind === 'streak' && (
        <div className="share-body share-streak">
          <div className="share-flame" aria-hidden="true"><Icon name="flame" size={34} /></div>
          <div>
            <div className="share-kicker">Training streak</div>
            <div className="share-big">{p.days ?? 0} <span>{Number(p.days) === 1 ? 'day' : 'days'} in a row</span></div>
            {p.bestDays !== undefined && p.bestDays !== null && <p className="share-detail">Longest streak: {p.bestDays} days</p>}
          </div>
        </div>
      )}
      {kind === 'rank' && (
        <div className="share-body share-rank">
          <div>
            <div className="share-kicker">{String(p.board || 'global').replace(/^./, (c) => c.toUpperCase())} leaderboard · {p.period || 'weekly'}</div>
            <div className="share-big">#{p.rank ?? '—'} <span>rank</span></div>
            <p className="share-detail">{p.points ?? 0} points{p.percentile !== undefined && p.percentile !== null ? ` · better than ${p.percentile}% of participants` : ''}</p>
          </div>
          <div className="share-trophy" aria-hidden="true"><Icon name="trophy" size={36} /></div>
        </div>
      )}
    </div>
  );
}

/* ================= Comments ================= */

function CommentComposer({ postId, parentId, onCreated, onCancel, autoFocus = false }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  useEffect(() => { if (autoFocus && inputRef.current) inputRef.current.focus(); }, [autoFocus]);
  const submit = async (e) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) { setError('Write a comment first.'); return; }
    setBusy(true); setError('');
    const res = await api(`/api/community/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: { body: text, ...(parentId ? { parentId } : {}) } });
    setBusy(false);
    if (!res.ok) { setError(errText(res, 'Could not post your comment.')); return; }
    setBody('');
    onCreated(res.data.comment);
  };
  return (
    <form className="comment-compose" onSubmit={submit}>
      <label className="sr-only" htmlFor={`comment-input-${postId}-${parentId || 'root'}`}>{parentId ? 'Write a reply' : 'Write a comment'}</label>
      <textarea
        id={`comment-input-${postId}-${parentId || 'root'}`}
        ref={inputRef}
        rows={parentId ? 2 : 2}
        maxLength={500}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={parentId ? 'Write a reply…' : 'Add a supportive comment…'}
      />
      {error && <div className="error" role="alert">{error}</div>}
      <div className="row gap wrap comment-compose-actions">
        <button type="submit" className="btn primary sm" disabled={busy || !body.trim()}>{busy ? 'Posting…' : parentId ? 'Reply' : 'Comment'}</button>
        {onCancel && <button type="button" className="btn ghost sm" onClick={onCancel} disabled={busy}>Cancel</button>}
        <span className="muted small comment-charcount">{body.length}/500</span>
      </div>
    </form>
  );
}

function CommentsSection({ post, onCountChange, onReport }) {
  const [comments, setComments] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(post.commentCount || 0);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = useCallback(async (nextPage = 1, append = false) => {
    setState(append ? 'loadingMore' : 'loading'); setError(''); setCode('');
    const res = await api(`/api/community/posts/${encodeURIComponent(post.id)}/comments?page=${nextPage}&limit=20`);
    if (!res.ok) { setState('error'); setError(errText(res, 'Could not load comments.')); setCode(errCode(res)); return; }
    const list = res.data.comments || [];
    setComments((prev) => append ? [...prev, ...list] : list);
    setPage(res.data.page || nextPage);
    setHasMore(!!res.data.hasMore);
    setTotal(res.data.total ?? list.length);
    setState('ready');
  }, [post.id]);

  useEffect(() => { load(1, false); }, [load]);

  const addComment = (comment) => {
    setComments((prev) => [...prev, comment]);
    const nextTotal = total + 1;
    setTotal(nextTotal);
    if (onCountChange) onCountChange(nextTotal);
    setReplyTo(null);
  };
  const removeComment = async (id) => {
    const res = await api(`/api/community/comments/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) { setError(errText(res, 'Could not delete the comment.')); return; }
    const removed = comments.filter((c) => c.id === id || c.parentId === id).length;
    setComments((prev) => prev.filter((c) => c.id !== id && c.parentId !== id));
    const nextTotal = Math.max(0, total - removed);
    setTotal(nextTotal);
    if (onCountChange) onCountChange(nextTotal);
    setConfirmDelete(null);
  };

  const roots = comments.filter((c) => !c.parentId);
  const repliesFor = (id) => comments.filter((c) => c.parentId === id);

  const renderComment = (c, isReply = false) => (
    <li key={c.id} className={cx('community-comment', isReply && 'is-reply')}>
      <div className="comment-head">
        <Avatar avatar={c.author && c.author.avatar} name={c.author && c.author.displayName} size="sm" />
        <div className="comment-meta">
          {c.author && c.author.id ? <Link to={`/app/community/u/${c.author.id}`} className="comment-author">{c.author.displayName || 'Member'}</Link> : <span className="comment-author">{c.author && c.author.displayName || 'Member'}</span>}
          <span className="muted small"> · {timeAgo(c.createdAt)}{c.isEdited ? ' · edited' : ''}</span>
        </div>
      </div>
      <p className="comment-body">{c.body}</p>
      <div className="comment-actions">
        {!isReply && (
          <button type="button" className="linkbtn small" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>
            {replyTo === c.id ? 'Cancel reply' : 'Reply'}
          </button>
        )}
        <button type="button" className="linkbtn small" onClick={() => onReport && onReport('comment', c.id)}>Report</button>
        {(c.canDelete || c.isMine) && (
          confirmDelete === c.id ? (
            <span className="comment-confirm">
              <span className="small">Delete?</span>
              <button type="button" className="linkbtn small danger" onClick={() => removeComment(c.id)}>Yes, delete</button>
              <button type="button" className="linkbtn small" onClick={() => setConfirmDelete(null)}>Keep</button>
            </span>
          ) : (
            <button type="button" className="linkbtn small danger" onClick={() => setConfirmDelete(c.id)}>Delete</button>
          )
        )}
      </div>
      {replyTo === c.id && (
        <CommentComposer postId={post.id} parentId={c.id} onCreated={addComment} onCancel={() => setReplyTo(null)} autoFocus />
      )}
      {repliesFor(c.id).length > 0 && (
        <ul className="community-comment-list replies">
          {repliesFor(c.id).map((r) => renderComment(r, true))}
        </ul>
      )}
    </li>
  );

  return (
    <div className="community-comments" id={`comments-${post.id}`}>
      <div className="comments-head">
        <h3>Comments <span className="muted small">({total})</span></h3>
        <button type="button" className="linkbtn small" onClick={() => load(1, false)}>Refresh</button>
      </div>
      <CommentComposer postId={post.id} onCreated={addComment} />
      {state === 'loading' && <Skeleton lines={2} />}
      {state === 'error' && <ApiNotice code={code} error={error} onRetry={() => load(1, false)} />}
      {state !== 'loading' && state !== 'error' && roots.length === 0 && (
        <p className="muted small">No comments yet. Start a friendly conversation.</p>
      )}
      {roots.length > 0 && (
        <ul className="community-comment-list">
          {roots.map((c) => renderComment(c))}
        </ul>
      )}
      {error && state !== 'error' && <div className="error" role="alert">{error}</div>}
      {hasMore && (
        <button type="button" className="btn ghost sm" onClick={() => load(page + 1, true)} disabled={state === 'loadingMore'}>
          {state === 'loadingMore' ? 'Loading…' : 'Load more comments'}
        </button>
      )}
    </div>
  );
}

/* ================= Post card ================= */

function PostCard({ post, onDeleted, onBlocked, onUpdated, onReport }) {
  const { user } = useApp();
  const [p, setP] = useState(post);
  useEffect(() => { setP(post); }, [post]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [reactBusy, setReactBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editBody, setEditBody] = useState(post.body || '');
  const [editVisibility, setEditVisibility] = useState(post.visibility || 'public');
  const [editBusy, setEditBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState('');
  const [followState, setFollowState] = useState(''); // '', 'accepted', 'pending'
  const [blocked, setBlocked] = useState(false);

  const author = p.author || { id: '', displayName: 'Member', avatar: 'spark' };
  const mine = p.isMine || (user && author.id === user.id);
  const canEdit = p.canEdit !== undefined ? p.canEdit : mine;
  const canDelete = p.canDelete !== undefined ? p.canDelete : mine;
  const meta = KIND_META[p.kind] || KIND_META.text;
  const counts = p.reactionCounts || { like: 0, love: 0, clap: 0, celebrate: 0, total: 0 };

  const react = async (type) => {
    if (reactBusy) return;
    setReactBusy(true); setError('');
    const res = await api(`/api/community/posts/${encodeURIComponent(p.id)}/react`, { method: 'POST', body: { reaction: type } });
    setReactBusy(false);
    if (!res.ok) { setError(errText(res, 'Could not save your reaction.')); return; }
    setP((cur) => ({ ...cur, reactionCounts: res.data.reactionCounts || cur.reactionCounts, myReaction: res.data.myReaction || null }));
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setEditBusy(true); setError('');
    const res = await api(`/api/community/posts/${encodeURIComponent(p.id)}`, { method: 'PATCH', body: { body: editBody.trim(), visibility: editVisibility } });
    setEditBusy(false);
    if (!res.ok) { setError(errText(res, 'Could not update your post.')); return; }
    const updated = res.data.post || { ...p, body: editBody.trim(), visibility: editVisibility, isEdited: true };
    setP(updated);
    if (onUpdated) onUpdated(updated);
    setEditOpen(false);
  };

  const removePost = async () => {
    setActionBusy('delete'); setError('');
    const res = await api(`/api/community/posts/${encodeURIComponent(p.id)}`, { method: 'DELETE' });
    setActionBusy('');
    if (!res.ok) { setError(errText(res, 'Could not delete your post.')); return; }
    if (onDeleted) onDeleted(p.id);
  };

  const toggleFollow = async () => {
    if (!author.id || mine) return;
    setActionBusy('follow'); setError('');
    if (followState) {
      const res = await api(`/api/community/follow/${encodeURIComponent(author.id)}`, { method: 'DELETE' });
      setActionBusy('');
      if (!res.ok) { setError(errText(res, 'Could not update follow.')); return; }
      setFollowState('');
    } else {
      const res = await api(`/api/community/follow/${encodeURIComponent(author.id)}`, { method: 'POST' });
      setActionBusy('');
      if (!res.ok) { setError(errText(res, 'Could not follow this member.')); return; }
      setFollowState(res.data.status || 'accepted');
    }
  };

  const blockAuthor = async () => {
    if (!author.id || mine) return;
    if (!window.confirm(`Block ${author.displayName || 'this member'}? You will not see their posts or comments, and they cannot interact with you.`)) return;
    setActionBusy('block'); setError('');
    const res = await api(`/api/community/block/${encodeURIComponent(author.id)}`, { method: 'POST' });
    setActionBusy('');
    if (!res.ok) { setError(errText(res, 'Could not block this member.')); return; }
    setBlocked(true);
    if (onBlocked) onBlocked(author.id);
  };

  if (blocked) return null;

  return (
    <article className={cx('card community-post', `kind-${p.kind || 'text'}`)} aria-label={`${author.displayName || 'Member'} post`}>
      <header className="post-head">
        <Link to={`/app/community/u/${author.id}`} className="post-author" aria-label={`View ${author.displayName || 'Member'} profile`}>
          <Avatar avatar={author.avatar} name={author.displayName} />
          <span className="post-author-text">
            <strong>{author.displayName || 'Member'}</strong>
            <span className="muted small">{timeAgo(p.createdAt)}{p.isEdited ? ' · edited' : ''}</span>
          </span>
        </Link>
        <div className="post-head-right">
          <span className="post-kind"><Icon name={meta.icon} size={13} /> {meta.label}</span>
          {p.visibility === 'followers' && <span className="post-visibility">Followers only</span>}
        </div>
      </header>

      {p.body && !editOpen && <p className="post-body">{p.body}</p>}
      {p.kind !== 'text' && !editOpen && <ShareCard kind={p.kind} payload={p.payload} />}

      {editOpen ? (
        <form className="post-edit community-stack" onSubmit={saveEdit}>
          <label className="field">
            <span>Caption</span>
            <textarea rows={3} maxLength={1000} value={editBody} onChange={(e) => setEditBody(e.target.value)} placeholder="Add a caption (optional for shared cards)." />
          </label>
          <label className="field">
            <span>Who can see this?</span>
            <select value={editVisibility} onChange={(e) => setEditVisibility(e.target.value)}>
              <option value="public">Public — anyone in the community</option>
              <option value="followers">Followers only</option>
            </select>
          </label>
          <div className="row gap wrap">
            <button type="submit" className="btn primary sm" disabled={editBusy}>{editBusy ? 'Saving…' : 'Save changes'}</button>
            <button type="button" className="btn ghost sm" onClick={() => { setEditOpen(false); setEditBody(p.body || ''); setEditVisibility(p.visibility || 'public'); }}>Cancel</button>
          </div>
        </form>
      ) : null}

      {!editOpen && (
        <>
          <div className="post-reactions" role="group" aria-label="Reactions">
            {REACTION_TYPES.map((r) => {
              const active = p.myReaction === r.id;
              return (
                <button key={r.id} type="button" className={cx('reaction-btn', active && 'active')} aria-pressed={active} aria-label={`${r.label}${counts[r.id] ? `, ${counts[r.id]}` : ''}`} onClick={() => react(r.id)} disabled={reactBusy}>
                  <Icon name={r.icon} size={15} />
                  <span className="reaction-count">{counts[r.id] || 0}</span>
                </button>
              );
            })}
            <button type="button" className="reaction-btn comment-toggle" aria-expanded={commentsOpen} aria-controls={`comments-${p.id}`} onClick={() => setCommentsOpen((v) => !v)}>
              <Icon name="chat" size={15} /> <span>{p.commentCount || 0}</span><span className="sr-only"> comments</span>
            </button>
          </div>

          <div className="post-actions">
            {!mine && author.id && (
              <>
                <button type="button" className="linkbtn small" onClick={toggleFollow} disabled={actionBusy === 'follow'}>
                  {followState === 'accepted' ? 'Following' : followState === 'pending' ? 'Requested' : 'Follow'}
                </button>
                <button type="button" className="linkbtn small" onClick={blockAuthor} disabled={actionBusy === 'block'}>Block</button>
              </>
            )}
            {!mine && (
              <button type="button" className="linkbtn small" onClick={() => onReport && onReport('post', p.id)}>Report</button>
            )}
            {canEdit && !editOpen && (
              <button type="button" className="linkbtn small" onClick={() => { setEditOpen(true); setEditBody(p.body || ''); setEditVisibility(p.visibility || 'public'); }}>Edit</button>
            )}
            {canDelete && (
              confirmDelete ? (
                <span className="post-confirm">
                  <span className="small">Delete this post?</span>
                  <button type="button" className="linkbtn small danger" onClick={removePost} disabled={actionBusy === 'delete'}>{actionBusy === 'delete' ? 'Deleting…' : 'Yes, delete'}</button>
                  <button type="button" className="linkbtn small" onClick={() => setConfirmDelete(false)}>Cancel</button>
                </span>
              ) : (
                <button type="button" className="linkbtn small danger" onClick={() => setConfirmDelete(true)}>Delete</button>
              )
            )}
          </div>
        </>
      )}

      {error && <div className="error" role="alert">{error}</div>}
      {commentsOpen && <CommentsSection post={p} onCountChange={(n) => setP((cur) => ({ ...cur, commentCount: n }))} onReport={(type, id) => onReport && onReport(type, id)} />}
    </article>
  );
}

/* ================= Community composer ================= */

function Composer({ initialKind = 'text', onClose, onCreated }) {
  const [kind, setKind] = useState(initialKind);
  const [body, setBody] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [shareKey, setShareKey] = useState('');
  const [options, setOptions] = useState(null);
  const [optionsState, setOptionsState] = useState('idle');
  const [optionsError, setOptionsError] = useState('');
  const [optionsCode, setOptionsCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');

  const loadOptions = useCallback(async () => {
    setOptionsState('loading'); setOptionsError(''); setOptionsCode('');
    const res = await api('/api/community/share-options');
    if (!res.ok) { setOptionsState('error'); setOptionsError(errText(res, 'Could not load your share options.')); setOptionsCode(errCode(res)); return; }
    setOptions(res.data || {});
    setOptionsState('ready');
  }, []);

  useEffect(() => {
    if (kind !== 'text' && !options && optionsState === 'idle') loadOptions();
  }, [kind, options, optionsState, loadOptions]);

  useEffect(() => {
    if (!options) return;
    if (kind === 'session') {
      const first = (options.sessions || [])[0];
      setShareKey(first ? first.shareKey || `session:${first.id}` : '');
    } else if (kind === 'achievement') {
      const first = (options.milestones || []).find((m) => m.earned !== false);
      setShareKey(first ? first.shareKey || `milestone:${first.id}` : '');
    } else if (kind === 'streak') {
      setShareKey(options.streak && options.streak.shareKey ? options.streak.shareKey : 'streak');
    } else if (kind === 'rank') {
      setShareKey(options.rank && options.rank.shareKey ? options.rank.shareKey : (options.rank && options.rank.optedIn ? 'rank' : ''));
    } else {
      setShareKey('');
    }
  }, [kind, options]);

  const selectedPreview = useMemo(() => {
    if (!options || kind === 'text') return null;
    if (kind === 'session') {
      const s = (options.sessions || []).find((x) => (x.shareKey || `session:${x.id}`) === shareKey);
      return s ? { kind, payload: s } : null;
    }
    if (kind === 'achievement') {
      const m = (options.milestones || []).find((x) => (x.shareKey || `milestone:${x.id}`) === shareKey);
      return m ? { kind, payload: { id: m.id, title: m.title || m.label, detail: m.detail } } : null;
    }
    if (kind === 'streak') return { kind, payload: options.streak || {} };
    if (kind === 'rank' && options.rank && options.rank.optedIn) return { kind, payload: options.rank };
    return null;
  }, [kind, options, shareKey]);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setCode('');
    if (kind === 'text' && !body.trim()) { setError('Write something first.'); return; }
    if (kind !== 'text' && !shareKey) { setError('Choose what you want to share.'); return; }
    setBusy(true);
    const payload = { kind, visibility, body: body.trim() };
    if (kind !== 'text') payload.shareKey = shareKey;
    const res = await api('/api/community/posts', { method: 'POST', body: payload });
    setBusy(false);
    if (!res.ok) { setError(errText(res, 'Could not publish your post.')); setCode(errCode(res)); return; }
    setBody('');
    if (onCreated) onCreated(res.data.post);
  };

  const shareDisabled = kind !== 'text' && !shareKey;

  return (
    <section className="card community-composer" aria-labelledby="composer-title">
      <div className="cardhead">
        <h2 id="composer-title">Create a post</h2>
        <button type="button" className="linkbtn small" onClick={onClose}>Close</button>
      </div>
      <div className="composer-kind-tabs" role="group" aria-label="Post type">
        {COMPOSER_TYPES.map((t) => (
          <button key={t.id} type="button" aria-pressed={kind === t.id} className={cx('composer-kind-tab', kind === t.id && 'active')} onClick={() => { setKind(t.id); setError(''); setCode(''); }}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="muted small">{COMPOSER_TYPES.find((t) => t.id === kind)?.hint}</p>

      <form className="community-stack" onSubmit={submit}>
        {kind === 'text' ? (
          <label className="field">
            <span>Your message</span>
            <textarea rows={4} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Share a training tip, ask a question or cheer someone on." />
            <span className="muted small composer-count">{body.length}/1000</span>
          </label>
        ) : (
          <div className="community-stack">
            {optionsState === 'loading' && <Skeleton lines={2} />}
            {optionsState === 'error' && <ApiNotice code={optionsCode} error={optionsError} onRetry={loadOptions} />}
            {optionsState === 'ready' && options && (
              <>
                {kind === 'session' && (
                  (options.sessions || []).length === 0 ? (
                    <div className="empty community-empty-inline"><p>You have no completed training sessions to share yet. Finish a drill, then share the result here.</p><Link to="/app/train" className="btn ghost sm">Go to Train</Link></div>
                  ) : (
                    <fieldset className="community-fieldset">
                      <legend>Choose a training result</legend>
                      <div className="share-option-list">
                        {(options.sessions || []).map((s) => {
                          const key = s.shareKey || `session:${s.id}`;
                          return (
                            <label key={s.id || key} className={cx('share-option', shareKey === key && 'selected')}>
                              <input type="radio" name="share-option" value={key} checked={shareKey === key} onChange={() => setShareKey(key)} />
                              <span><strong>{s.gameName || s.gameSlug}</strong><span className="muted small"> · {s.skillName || s.skill} · Level {s.level} · {s.score} points · {shortDate(s.date)}</span></span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  )
                )}
                {kind === 'achievement' && (
                  (options.milestones || []).filter((m) => m.earned !== false).length === 0 ? (
                    <div className="empty community-empty-inline"><p>No milestones earned yet. Keep training — real milestones appear here when you earn them.</p></div>
                  ) : (
                    <fieldset className="community-fieldset">
                      <legend>Choose a milestone</legend>
                      <div className="share-option-list">
                        {(options.milestones || []).filter((m) => m.earned !== false).map((m) => {
                          const key = m.shareKey || `milestone:${m.id}`;
                          return (
                            <label key={m.id || key} className={cx('share-option', shareKey === key && 'selected')}>
                              <input type="radio" name="share-option" value={key} checked={shareKey === key} onChange={() => setShareKey(key)} />
                              <span><strong>{m.title || m.label}</strong>{m.detail && <span className="muted small"> · {m.detail}</span>}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  )
                )}
                {kind === 'streak' && (
                  <div className="share-option selected static">
                    <Icon name="flame" size={18} />
                    <span><strong>{options.streak?.days ?? 0} day streak</strong><span className="muted small"> · longest {options.streak?.bestDays ?? options.streak?.days ?? 0} days</span></span>
                  </div>
                )}
                {kind === 'rank' && (
                  options.rank && options.rank.optedIn && options.rank.rank ? (
                    <div className="share-option selected static">
                      <Icon name="trophy" size={18} />
                      <span><strong>#{options.rank.rank} · {options.rank.board || 'global'} · {options.rank.period || 'weekly'}</strong><span className="muted small"> · {options.rank.points || 0} points</span></span>
                    </div>
                  ) : (
                    <div className="empty community-empty-inline">
                      <p>You need to join leaderboards and have a ranked result before you can share a rank. Viewing leaderboards stays free and private.</p>
                      <Link to="/app/community/settings" className="btn ghost sm">Leaderboard settings</Link>
                    </div>
                  )
                )}
                {selectedPreview && (
                  <div className="composer-preview">
                    <div className="kicker">Preview</div>
                    <ShareCard kind={selectedPreview.kind} payload={selectedPreview.payload} />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {kind !== 'text' && (
          <label className="field">
            <span>Caption (optional)</span>
            <textarea rows={2} maxLength={280} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a short note about this share." />
          </label>
        )}

        <fieldset className="community-fieldset">
          <legend>Who can see this?</legend>
          <div className="visibility-options">
            <label className={cx('visibility-option', visibility === 'public' && 'selected')}>
              <input type="radio" name="visibility" value="public" checked={visibility === 'public'} onChange={() => setVisibility('public')} />
              <span><strong>Public</strong><span className="muted small"> Anyone in the WiAstro community can see this post.</span></span>
            </label>
            <label className={cx('visibility-option', visibility === 'followers' && 'selected')}>
              <input type="radio" name="visibility" value="followers" checked={visibility === 'followers'} onChange={() => setVisibility('followers')} />
              <span><strong>Followers only</strong><span className="muted small"> Only members whose follow request you accepted can see this.</span></span>
            </label>
          </div>
        </fieldset>

        <p className="community-privacy-note"><Icon name="lock" size={14} /> Only what you choose here becomes public. Your email, assessments, private progress and full training history are never posted. Posting does not give marketing permission.</p>

        <ApiNotice code={code} error={error && !code ? error : ''} />
        <div className="row gap wrap">
          <button type="submit" className="btn primary" disabled={busy || (kind === 'text' ? !body.trim() : shareDisabled || optionsState === 'loading')}>
            {busy ? 'Publishing…' : 'Publish post'}
          </button>
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </section>
  );
}

/* ================= Community home ================= */

export function CommunityPage() {
  const { user } = useApp();
  const [searchParams] = useSearchParams();
  const composeParam = searchParams.get('compose');
  const [tab, setTab] = useState('all');
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerKind, setComposerKind] = useState('text');
  const [reportTarget, setReportTarget] = useState(null);
  const requestRef = useRef(0);

  const openComposer = (kind = 'text') => { setComposerKind(kind); setComposerOpen(true); };
  useEffect(() => {
    if (composeParam) {
      setComposerKind(KIND_TO_COMPOSE[composeParam] || 'text');
      setComposerOpen(true);
    }
  }, [composeParam]);

  const loadFeed = useCallback(async (nextTab, nextPage, append) => {
    const req = ++requestRef.current;
    if (!append) setState('loading');
    setError(''); setCode('');
    const res = await api(`/api/community/feed?tab=${nextTab}&page=${nextPage}&limit=10`);
    if (req !== requestRef.current) return;
    if (!res.ok) { setState('error'); setError(errText(res, 'Could not load the community feed.')); setCode(errCode(res)); return; }
    const list = res.data.posts || [];
    setPosts((prev) => append ? [...prev, ...list] : list);
    setPage(res.data.page || nextPage);
    setHasMore(!!res.data.hasMore);
    setTotal(res.data.total ?? list.length);
    setState('ready');
  }, []);

  useEffect(() => { loadFeed(tab, 1, false); setPage(1); }, [tab, loadFeed]);

  const switchTab = (next) => { if (next === tab) return; setPosts([]); setTab(next); window.scrollTo?.({ top: 0, behavior: 'smooth' }); };
  const onCreated = (post) => {
    if (!post) return;
    setPosts((prev) => [post, ...prev.filter((p) => p.id !== post.id)]);
    setTotal((t) => t + 1);
    setComposerOpen(false);
  };
  const onDeleted = (id) => { setPosts((prev) => prev.filter((p) => p.id !== id)); setTotal((t) => Math.max(0, t - 1)); };
  const onUpdated = (updated) => setPosts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
  const onBlocked = (userId) => setPosts((prev) => prev.filter((p) => !p.author || p.author.id !== userId));
  const openReport = (targetType, targetId) => setReportTarget({ targetType, targetId, targetLabel: targetType === 'comment' ? 'comment' : 'post' });

  return (
    <div className="page community-page">
      <div className="pagehead community-head">
        <div>
          <div className="kicker">COMMUNITY</div>
          <h1>Better together</h1>
          <p className="lead">Share real training results, celebrate milestones and cheer on other members. Only what you choose to share is public.</p>
        </div>
        <div className="community-head-actions">
          <button type="button" className="btn primary" onClick={() => openComposer('text')}><Icon name="spark" size={16} /> New post</button>
          <Link to="/app/community/settings" className="btn ghost">Settings</Link>
        </div>
      </div>

      <div className="community-links-row">
        <Link to="/app/leaderboards" className="community-quick-link"><Icon name="trophy" size={17} /><span><strong>Leaderboards</strong><small>See where your real sessions rank</small></span></Link>
        <Link to="/app/community/guidelines" className="community-quick-link"><Icon name="book" size={17} /><span><strong>Community guidelines</strong><small>How we keep this space healthy</small></span></Link>
        <Link to="/app/community/settings" className="community-quick-link"><Icon name="lock" size={17} /><span><strong>Privacy controls</strong><small>Public profile, leaderboards and reports</small></span></Link>
      </div>

      <div className="community-feed-tabs" role="group" aria-label="Feed view">
        <button type="button" aria-pressed={tab === 'all'} className={cx('community-tab', tab === 'all' && 'active')} onClick={() => switchTab('all')}>Community feed</button>
        <button type="button" aria-pressed={tab === 'following'} className={cx('community-tab', tab === 'following' && 'active')} onClick={() => switchTab('following')}>Following</button>
        <span className="muted small community-feed-count">{total} {total === 1 ? 'post' : 'posts'}</span>
      </div>

      {composerOpen && <Composer initialKind={composerKind} onClose={() => setComposerOpen(false)} onCreated={onCreated} />}

      {state === 'loading' && (
        <div className="community-stack" aria-busy="true">
          <Skeleton lines={4} /><Skeleton lines={3} />
        </div>
      )}
      {state === 'error' && <ApiNotice code={code} error={error} onRetry={() => loadFeed(tab, 1, false)} />}

      {state === 'ready' && posts.length === 0 && (
        <div className="card empty community-empty">
          <span className="community-empty-icon" aria-hidden="true"><Icon name="chat" size={28} /></span>
          {tab === 'following' ? (
            <>
              <h2>Your following feed is quiet</h2>
              <p>Follow members from the community feed or their public profiles to see their posts here.</p>
              <button type="button" className="btn primary" onClick={() => switchTab('all')}>Explore the community</button>
            </>
          ) : (
            <>
              <h2>No community posts yet</h2>
              <p>Be the first to share a real training result or say hello. WiAstro does not create fake posts, fake users or fake activity.</p>
              <button type="button" className="btn primary" onClick={() => openComposer('session')}>Share a training result</button>
            </>
          )}
        </div>
      )}

      {state !== 'loading' && posts.length > 0 && (
        <div className="community-feed-list">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onDeleted={onDeleted} onUpdated={onUpdated} onBlocked={onBlocked} onReport={openReport} />
          ))}
          {hasMore && (
            <div className="community-loadmore">
              <button type="button" className="btn ghost" onClick={() => loadFeed(tab, page + 1, true)} disabled={state === 'loadingMore'}>
                {state === 'loadingMore' ? 'Loading more…' : 'Load more posts'}
              </button>
            </div>
          )}
        </div>
      )}

      {reportTarget && (
        <ReportDialog targetType={reportTarget.targetType} targetId={reportTarget.targetId} targetLabel={reportTarget.targetLabel} onClose={() => setReportTarget(null)} />
      )}
    </div>
  );
}

/* ================= Leaderboards ================= */

const BOARD_LABEL = { global: 'Global', skill: 'By skill', exercise: 'By exercise' };
const PERIOD_LABEL = { weekly: 'Weekly', monthly: 'Monthly', all: 'All-time' };

function normalizeLeaderboard(d) {
  if (!d) return null;
  return {
    ...d,
    entries: Array.isArray(d.entries) ? d.entries : [],
    me: d.me || { optedIn: false },
    badges: Array.isArray(d.badges) ? d.badges : [],
    milestones: Array.isArray(d.milestones) ? d.milestones : [],
    rules: d.rules || {},
  };
}

export function LeaderboardsPage() {
  const [board, setBoard] = useState('global');
  const [period, setPeriod] = useState('weekly');
  const [skill, setSkill] = useState(SKILLS[0].id);
  const [game, setGame] = useState(GAMES[0].slug);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [reportEntry, setReportEntry] = useState(null);
  const reqRef = useRef(0);

  useEffect(() => { setPage(1); }, [board, period, skill, game]);

  const load = useCallback(async () => {
    const req = ++reqRef.current;
    setState('loading'); setError(''); setCode('');
    const params = new URLSearchParams({ board, period, page: String(page), limit: '20' });
    if (board === 'skill') params.set('skill', skill);
    if (board === 'exercise') params.set('game', game);
    const res = await api(`/api/leaderboards?${params.toString()}`);
    if (req !== reqRef.current) return;
    if (!res.ok) { setState('error'); setError(errText(res, 'Could not load leaderboards.')); setCode(errCode(res)); return; }
    setData(normalizeLeaderboard(res.data));
    setState('ready');
  }, [board, period, skill, game, page]);

  useEffect(() => { load(); }, [load]);

  const entries = data ? data.entries : [];
  const podium = page === 1 ? entries.slice(0, 3) : [];
  const rest = page === 1 ? entries.slice(3) : entries;
  const me = data ? data.me : null;
  const rules = data ? data.rules : {};
  const boardTitle = board === 'global' ? 'Global rankings' : board === 'skill' ? `${(SKILLS.find((s) => s.id === skill) || SKILLS[0]).name} rankings` : `${(GAMES.find((g) => g.slug === game) || GAMES[0]).name} rankings`;

  return (
    <div className="page leaderboards-page">
      <div className="pagehead community-head">
        <div>
          <div className="kicker">LEADERBOARDS</div>
          <h1>Train. Rank. Celebrate.</h1>
          <p className="lead">Fair rankings built only from validated training sessions. Participation is voluntary, and you can choose a display name or an anonymous identity.</p>
        </div>
        <div className="community-head-actions">
          <Link to="/app/community/settings" className="btn primary">Leaderboard settings</Link>
          <Link to="/app/community" className="btn ghost">Community</Link>
        </div>
      </div>

      <section className="card leaderboard-controls" aria-label="Leaderboard filters">
        <div className="control-group">
          <span className="control-label">Board</span>
          <div className="segmented" role="group" aria-label="Leaderboard board">
            {Object.entries(BOARD_LABEL).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={board === id} className={cx('segment', board === id && 'active')} onClick={() => setBoard(id)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="control-group">
          <span className="control-label">Period</span>
          <div className="segmented" role="group" aria-label="Leaderboard period">
            {Object.entries(PERIOD_LABEL).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={period === id} className={cx('segment', period === id && 'active')} onClick={() => setPeriod(id)}>{label}</button>
            ))}
          </div>
        </div>
        {board === 'skill' && (
          <label className="field leaderboard-select">
            <span>Cognitive skill</span>
            <select value={skill} onChange={(e) => setSkill(e.target.value)}>
              {SKILLS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        {board === 'exercise' && (
          <label className="field leaderboard-select">
            <span>Exercise</span>
            <select value={game} onChange={(e) => setGame(e.target.value)}>
              {SKILLS.map((s) => (
                <optgroup key={s.id} label={s.name}>
                  {GAMES.filter((g) => g.skill === s.id).map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </section>

      {state === 'loading' && <div className="community-stack" aria-busy="true"><Skeleton lines={4} /><Skeleton lines={4} /></div>}
      {state === 'error' && <ApiNotice code={code} error={error} onRetry={load} />}

      {state === 'ready' && data && (
        <>
          {me && me.optedIn ? (
            <section className="card leaderboard-me" aria-label="Your leaderboard summary">
              <div className="leaderboard-me-main">
                <div>
                  <div className="kicker">YOUR POSITION · {PERIOD_LABEL[period].toUpperCase()}</div>
                  {me.rank ? (
                    <div className="my-rank-line">
                      <span className="my-rank">#{me.rank}</span>
                      <span className="my-percentile">Better than {me.percentile ?? 0}% of participants</span>
                    </div>
                  ) : (
                    <p className="leaderboard-unranked">You are opted in. Complete a training session to enter this board.</p>
                  )}
                  <p className="muted small">
                    {me.displayName || 'Your display name'}{me.anonymous ? ' · Anonymous identity' : ''} · {me.points ?? 0} points{me.sessions !== undefined ? ` · ${me.sessions} scoring sessions` : ''}
                  </p>
                </div>
                <div className="leaderboard-me-actions">
                  {me.rank && <Movement value={me.movement} />}
                  {me.rank && <Link to="/app/community?compose=rank" className="btn ghost sm">Share my rank</Link>}
                  <Link to="/app/community/settings" className="btn ghost sm">Change privacy</Link>
                </div>
              </div>
              {me.history && me.history.length > 0 && (
                <div className="rank-history">
                  <span className="control-label">Rank history</span>
                  <ul className="rank-history-list">
                    {me.history.slice(-8).map((h, i) => (
                      <li key={`${h.snapshotDate || h.periodKey || 'h'}-${i}`}>
                        <span className="muted small">{h.snapshotDate || h.periodKey}</span>
                        <strong>#{h.rank}</strong>
                        <span className="muted small">{h.points || 0} pts</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(data.badges.length > 0 || data.milestones.length > 0) && (
                <div className="leaderboard-recognition">
                  {data.badges.length > 0 && (
                    <div>
                      <span className="control-label">Badges</span>
                      <div className="badge-row">
                        {data.badges.map((b, i) => (
                          <span key={`${b.badge || b.id || 'badge'}-${i}`} className="leaderboard-badge"><Icon name="medal" size={14} /> {b.label || b.badge}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {data.milestones.length > 0 && (
                    <div>
                      <span className="control-label">Milestones</span>
                      <div className="badge-row">
                        {data.milestones.map((m, i) => (
                          <span key={`${m.id || m.label || 'm'}-${i}`} className={cx('milestone-chip', m.earned && 'earned')}>
                            <Icon name={m.earned ? 'check' : 'lock'} size={13} /> {m.label || m.id}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          ) : (
            <section className="card leaderboard-join" aria-label="Leaderboard participation">
              <div className="leaderboard-join-icon" aria-hidden="true"><Icon name="trophy" size={26} /></div>
              <div>
                <h2>You are training privately</h2>
                <p className="muted">Leaderboards are opt-in. You can view every board without joining. Join when you want your validated results to appear under your display name or as an anonymous member.</p>
                <Link to="/app/community/settings" className="btn primary sm">Join leaderboards</Link>
              </div>
            </section>
          )}

          {data.totalParticipants > 0 && (
            <p className="muted small leaderboard-participants">{data.totalParticipants} participating {data.totalParticipants === 1 ? 'member' : 'members'} on {boardTitle.toLowerCase()} · {PERIOD_LABEL[period]} · updates after each completed exercise.</p>
          )}

          {entries.length === 0 ? (
            <div className="card empty community-empty">
              <span className="community-empty-icon" aria-hidden="true"><Icon name="trophy" size={28} /></span>
              <h2>No ranked results here yet</h2>
              <p>Leaderboards start empty and only show real, validated sessions from opted-in members. WiAstro never creates fake users, fake ranks or fake activity.</p>
              <Link to="/app/train" className="btn primary">Train a session</Link>
            </div>
          ) : (
            <>
              {podium.length > 0 && (
                <section className="podium" aria-label="Top ranked members">
                  {[podium[1], podium[0], podium[2]].filter(Boolean).map((e) => {
                    const place = e.rank || entries.findIndex((x) => x.userId === e.userId) + 1;
                    return (
                      <div key={e.userId || place} className={cx('podium-card', `place-${place}`)}>
                        <div className="podium-rank"><Icon name="medal" size={15} /> <span>#{place}</span></div>
                        <Avatar avatar={e.anonymous ? 'spark' : e.avatar} name={e.anonymous ? 'A' : e.displayName} size="lg" />
                        {e.anonymous || !e.userId ? <strong className="podium-name">Anonymous Trainer</strong> : <Link to={`/app/community/u/${e.userId}`} className="podium-name">{e.displayName || 'Member'}</Link>}
                        <div className="podium-points">{e.points ?? 0} <span>pts</span></div>
                        <div className="podium-meta"><span>{e.sessions ?? 0} sessions</span><Movement value={e.movement} /></div>
                        {!e.isMe && e.userId && <button type="button" className="linkbtn small" onClick={() => setReportEntry(e)}>Report suspicious score</button>}
                      </div>
                    );
                  })}
                </section>
              )}
              {rest.length > 0 && (
                <section className="card leaderboard-table-card" aria-label="Full rankings">
                  <div className="leaderboard-table-wrap">
                    <table className="leaderboard-table">
                      <caption className="sr-only">{boardTitle} — {PERIOD_LABEL[period]}</caption>
                      <thead>
                        <tr><th scope="col">Rank</th><th scope="col">Member</th><th scope="col">Points</th><th scope="col">Sessions</th><th scope="col">Best score</th><th scope="col">Move</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
                      </thead>
                      <tbody>
                        {rest.map((e) => (
                          <tr key={e.userId || e.rank} className={cx(e.isMe && 'is-me')}>
                            <td><strong>#{e.rank}</strong></td>
                            <td>
                              <div className="leaderboard-member">
                                <Avatar avatar={e.anonymous ? 'spark' : e.avatar} name={e.anonymous ? 'A' : e.displayName} size="sm" />
                                {e.anonymous || !e.userId ? <span>Anonymous Trainer</span> : <Link to={`/app/community/u/${e.userId}`}>{e.displayName || 'Member'}</Link>}
                                {e.isMe && <span className="pill">You</span>}
                              </div>
                            </td>
                            <td><strong>{e.points ?? 0}</strong></td>
                            <td>{e.sessions ?? 0}</td>
                            <td>{e.bestScore ?? '—'}</td>
                            <td><Movement value={e.movement} />{e.percentile !== undefined && e.percentile !== null && <span className="muted small leaderboard-top-pct">Top {Math.max(1, 100 - e.percentile)}%</span>}</td>
                            <td className="leaderboard-actions-cell">
                              {!e.isMe && e.userId && <button type="button" className="linkbtn small" onClick={() => setReportEntry(e)}>Report</button>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              <div className="leaderboard-pagination">
                <button type="button" className="btn ghost sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Previous</button>
                <span className="muted small">Page {page}</span>
                <button type="button" className="btn ghost sm" onClick={() => setPage((p) => p + 1)} disabled={!data.entries || data.entries.length < 20}>Next</button>
              </div>
            </>
          )}

          <details className="card leaderboard-rules" open={false}>
            <summary><span><Icon name="book" size={18} /> How rankings work</span><span className="muted small">Fair scoring, anti-inflation and privacy</span></summary>
            <div className="leaderboard-rules-body">
              <p className="muted">{rules.summary || 'Rankings use only completed sessions saved to your account and validated on the server. Each session earns ranked points based on its score, difficulty level and accuracy.'}</p>
              <div className="rules-grid">
                <div>
                  <h3>How points are scored</h3>
                  <ul>{(rules.points || ['Each session score is weighted by exercise difficulty level and accuracy.', 'Minimum accuracy and trial checks stop empty or random clicking from scoring.']).map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
                <div>
                  <h3>How we keep it fair</h3>
                  <ul>{(rules.fairness || ['Only your best session per exercise each UTC day counts.', 'Daily scoring sessions are capped, so unlimited attempts cannot inflate a rank.', 'Repeated low-level exercises earn less than higher-level play.', 'Server validation filters impossible results; suspicious scores can be hidden while reviewed.']).map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
                <div>
                  <h3>Periods and boards</h3>
                  <ul>{(rules.periods || ['Weekly boards reset every Monday at 00:00 UTC.', 'Monthly boards follow the calendar month in UTC.', 'All-time boards count every validated session.', 'Global boards total ranked points across exercises; skill boards group by cognitive skill; exercise boards show the best single performance per exercise.']).map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
                <div>
                  <h3>Privacy and participation</h3>
                  <ul>{(rules.privacy || ['Leaderboards are opt-in and off by default.', 'You can show a display name or an anonymous identity and change it at any time.', 'Premium members can opt out and still view all rankings; free members can opt in too.', 'Email addresses, assessments and private training history never appear publicly.']).map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              </div>
              <p className="muted small">See a suspicious score? Use “Report suspicious score”. Flagged scores may be temporarily hidden while a moderator reviews them. A report does not prove cheating.</p>
            </div>
          </details>
        </>
      )}

      {reportEntry && (
        <ReportDialog targetType="leaderboard" targetId={reportEntry.userId} targetLabel="suspicious leaderboard score" onClose={() => setReportEntry(null)} />
      )}
    </div>
  );
}

/* ================= Public profile ================= */

export function PublicProfilePage() {
  const { userId } = useParams();
  const { user } = useApp();
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionCode, setActionCode] = useState('');
  const [busy, setBusy] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const req = ++reqRef.current;
    setState('loading'); setError(''); setCode('');
    const res = await api(`/api/community/users/${encodeURIComponent(userId)}`);
    if (req !== reqRef.current) return;
    if (!res.ok) { setState('error'); setError(errText(res, 'Could not load this profile.')); setCode(errCode(res)); return; }
    setData(res.data || {});
    setState('ready');
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const profile = data ? data.profile || {} : {};
  const posts = data && Array.isArray(data.posts) ? data.posts : [];
  const badges = data && Array.isArray(data.badges) ? data.badges : [];
  const isMe = !!profile.isMe || (user && profile.id === user.id);

  const refreshQuiet = async () => {
    const res = await api(`/api/community/users/${encodeURIComponent(userId)}`);
    if (res.ok) setData(res.data || {});
  };

  const toggleFollow = async () => {
    setBusy('follow'); setActionError(''); setActionCode('');
    const targetId = profile.id || userId;
    const following = profile.isFollowing || profile.followStatus;
    const res = following
      ? await api(`/api/community/follow/${encodeURIComponent(targetId)}`, { method: 'DELETE' })
      : await api(`/api/community/follow/${encodeURIComponent(targetId)}`, { method: 'POST' });
    setBusy('');
    if (!res.ok) { setActionError(errText(res, 'Could not update follow.')); setActionCode(errCode(res)); return; }
    await refreshQuiet();
  };

  const toggleBlock = async () => {
    setActionError(''); setActionCode('');
    if (!profile.isBlocked && !window.confirm(`Block ${profile.displayName || 'this member'}? You will not see their posts or comments, and they cannot interact with you.`)) return;
    setBusy('block');
    const targetId = profile.id || userId;
    const res = profile.isBlocked
      ? await api(`/api/community/block/${encodeURIComponent(targetId)}`, { method: 'DELETE' })
      : await api(`/api/community/block/${encodeURIComponent(targetId)}`, { method: 'POST' });
    setBusy('');
    if (!res.ok) { setActionError(errText(res, 'Could not update block.')); setActionCode(errCode(res)); return; }
    await refreshQuiet();
  };

  if (state === 'loading') return <div className="page community-page"><Skeleton lines={5} /><Skeleton lines={4} /></div>;
  if (state === 'error') return <div className="page community-page"><Link to="/app/community" className="backlink">← Community</Link><ApiNotice code={code} error={error} onRetry={load} /></div>;

  return (
    <div className="page community-page public-profile-page">
      <Link to="/app/community" className="backlink">← Community</Link>
      <section className="card profile-hero">
        <div className="profile-hero-main">
          <Avatar avatar={profile.avatar} name={profile.displayName} size="xl" />
          <div className="profile-hero-text">
            <div className="kicker">{profile.isPrivate ? 'PRIVATE PROFILE' : profile.publicProfile ? 'PUBLIC PROFILE' : 'COMMUNITY MEMBER'}</div>
            <h1>{profile.displayName || 'Community member'}</h1>
            {profile.isPrivate ? (
              <p className="muted">This profile is private. Follow this member to request access to their followers-only posts if they accept.</p>
            ) : (
              <>
                {profile.bio && <p className="profile-bio">{profile.bio}</p>}
                <div className="profile-stats">
                  <span><strong>{profile.followerCount ?? 0}</strong> followers</span>
                  <span><strong>{profile.followingCount ?? 0}</strong> following</span>
                  {profile.leaderboardOptIn && <span className="pill">Leaderboards{profile.leaderboardAnonymous ? ' · anonymous' : ''}</span>}
                </div>
              </>
            )}
          </div>
        </div>
        {!isMe && !profile.isBlocked && (
          <div className="profile-actions">
            <button type="button" className="btn primary sm" onClick={toggleFollow} disabled={busy === 'follow'}>
              {busy === 'follow' ? 'Please wait…' : profile.followStatus === 'pending' ? 'Cancel follow request' : (profile.isFollowing || profile.followStatus === 'accepted') ? 'Following' : 'Follow'}
            </button>
            <button type="button" className="btn ghost sm" onClick={() => setReportOpen(true)}>Report member</button>
            <button type="button" className="btn ghost sm danger-outline" onClick={toggleBlock} disabled={busy === 'block'}>{busy === 'block' ? 'Please wait…' : 'Block'}</button>
          </div>
        )}
        {isMe && (
          <div className="profile-actions">
            <Link to="/app/community/settings" className="btn primary sm">Edit privacy and profile</Link>
          </div>
        )}
      </section>

      {profile.isBlocked && (
        <div className="notice profile-blocked" role="status">
          <strong>You have blocked {profile.displayName || 'this member'}.</strong>
          <p className="small">You cannot see each other's posts or interact. Unblock to view this profile again.</p>
          <button type="button" className="btn ghost sm" onClick={toggleBlock} disabled={busy === 'block'}>Unblock</button>
        </div>
      )}
      {actionCode || actionError ? <ApiNotice code={actionCode} error={actionError && !actionCode ? actionError : ''} /> : null}

      {badges.length > 0 && !profile.isPrivate && (
        <section className="card profile-badges" aria-label="Leaderboard badges">
          <div className="cardhead"><h2>Recognition</h2><span className="muted small">Earned on real leaderboards</span></div>
          <div className="badge-row">
            {badges.map((b, i) => <span key={`${b.badge || 'badge'}-${b.board || ''}-${b.period || ''}-${b.periodKey || ''}-${i}`} className="leaderboard-badge"><Icon name="medal" size={14} /> {b.label || b.badge}</span>)}
          </div>
        </section>
      )}

      {!profile.isBlocked && !profile.isPrivate && (
        <section className="community-feed-list" aria-label="Public posts">
          <div className="cardhead"><h2>Posts</h2><span className="muted small">{posts.length} visible</span></div>
          {posts.length === 0 ? (
            <div className="card empty community-empty"><p>{isMe ? 'You have no visible posts yet.' : 'This member has no public posts yet.'}</p>{isMe && <Link to="/app/community" className="btn primary sm">Create a post</Link>}</div>
          ) : posts.map((post) => (
            <PostCard key={post.id} post={post} onDeleted={(id) => setData((d) => ({ ...d, posts: (d.posts || []).filter((p) => p.id !== id) }))} onBlocked={() => refreshQuiet()} onReport={(targetType, targetId) => { if (targetType === 'post') setReportOpen(false); setReportTarget({ targetType, targetId }); }} onUpdated={(updated) => setData((d) => ({ ...d, posts: (d.posts || []).map((p) => p.id === updated.id ? updated : p) }))} />
          ))}
        </section>
      )}

      {profile.isBlocked && (
        <div className="card empty community-empty"><p>Posts are hidden while this member is blocked.</p></div>
      )}
      {profile.isPrivate && !profile.isBlocked && (
        <div className="card empty community-empty"><span className="community-empty-icon" aria-hidden="true"><Icon name="lock" size={26} /></span><h2>Private profile</h2><p>Follow to request access. If this member accepts, their followers-only posts can appear here.</p></div>
      )}

      {reportOpen && !reportTarget && (
        <ReportDialog targetType="user" targetId={profile.id || userId} targetLabel="member" onClose={() => setReportOpen(false)} />
      )}
      {reportTarget && (
        <ReportDialog targetType={reportTarget.targetType} targetId={reportTarget.targetId} targetLabel={reportTarget.targetType === 'comment' ? 'comment' : 'post'} onClose={() => setReportTarget(null)} />
      )}
    </div>
  );
}

/* ================= Community settings ================= */

function ToggleRow({ checked, onChange, title, description, id }) {
  return (
    <label className={cx('community-toggle', checked && 'on')} htmlFor={id}>
      <span className="community-toggle-text"><strong>{title}</strong><span className="muted small">{description}</span></span>
      <span className="community-switch">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="community-switch-track" aria-hidden="true"><span className="community-switch-thumb" /></span>
      </span>
    </label>
  );
}

function StatusPill({ status }) {
  const s = ['resolved', 'dismissed', 'open', 'hidden', 'removed'].includes(status) ? status : 'open';
  return <span className={cx('status-pill', `status-${s}`)}>{STATUS_LABEL[s] || s}</span>;
}

export function CommunitySettingsPage() {
  const { user } = useApp();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ displayName: '', bio: '', avatar: 'spark', publicProfile: false, leaderboardOptIn: false, leaderboardAnonymous: false, marketingPermission: false });
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saveCode, setSaveCode] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [reports, setReports] = useState([]);
  const [sideError, setSideError] = useState('');
  const [sideCode, setSideCode] = useState('');

  const applyProfile = (p) => {
    setProfile(p);
    setForm({
      displayName: p.displayName || '',
      bio: p.bio || '',
      avatar: p.avatar || 'spark',
      publicProfile: !!p.publicProfile,
      leaderboardOptIn: !!p.leaderboardOptIn,
      leaderboardAnonymous: !!p.leaderboardAnonymous,
      marketingPermission: !!p.marketingPermission,
    });
  };

  const loadSide = useCallback(async () => {
    setSideError(''); setSideCode('');
    const [req, blk, rep] = await Promise.all([
      api('/api/community/follow-requests'),
      api('/api/community/blocked'),
      api('/api/community/my-reports'),
    ]);
    if (req.ok) setRequests(req.data.requests || []);
    if (blk.ok) setBlocked(blk.data.users || []);
    if (rep.ok) setReports(rep.data.reports || []);
    const bad = [req, blk, rep].find((r) => !r.ok);
    if (bad) { setSideError(errText(bad, 'Could not load all community details.')); setSideCode(errCode(bad)); }
  }, []);

  const load = useCallback(async () => {
    setState('loading'); setError(''); setCode('');
    const res = await api('/api/community/profile');
    if (!res.ok) { setState('error'); setError(errText(res, 'Could not load your community settings.')); setCode(errCode(res)); return; }
    applyProfile(res.data.profile || {});
    setState('ready');
    loadSide();
  }, [loadSide]);

  useEffect(() => { load(); }, [load]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async (e) => {
    e.preventDefault();
    setSaveError(''); setSaveCode(''); setNotice('');
    const name = form.displayName.trim();
    if (name && (name.length < 2 || name.length > 30)) { setSaveError('Display names must be 2 to 30 characters.'); return; }
    if ((form.publicProfile || form.leaderboardOptIn) && name.length < 2) {
      setSaveError('Choose a public display name (2 to 30 characters) before turning on your public profile or leaderboard participation.');
      return;
    }
    setBusy(true);
    const res = await api('/api/community/profile', { method: 'PATCH', body: {
      displayName: name,
      bio: form.bio.trim(),
      avatar: form.avatar,
      publicProfile: form.publicProfile,
      leaderboardOptIn: form.leaderboardOptIn,
      leaderboardAnonymous: form.leaderboardAnonymous,
      marketingPermission: form.marketingPermission,
    } });
    setBusy(false);
    if (!res.ok) { setSaveError(errText(res, 'Could not save your settings.')); setSaveCode(errCode(res)); return; }
    applyProfile(res.data.profile || {});
    setNotice('Your community settings are saved.');
  };

  const answerRequest = async (requesterId, accept) => {
    setSideError(''); setSideCode('');
    const res = await api(`/api/community/follow-requests/${encodeURIComponent(requesterId)}`, { method: 'POST', body: { accept } });
    if (!res.ok) { setSideError(errText(res, 'Could not answer the follow request.')); setSideCode(errCode(res)); return; }
    setRequests((list) => list.filter((r) => (r.user && r.user.id !== requesterId) && r.id !== requesterId));
  };

  const unblock = async (userId) => {
    setSideError(''); setSideCode('');
    const res = await api(`/api/community/block/${encodeURIComponent(userId)}`, { method: 'DELETE' });
    if (!res.ok) { setSideError(errText(res, 'Could not unblock this member.')); setSideCode(errCode(res)); return; }
    setBlocked((list) => list.filter((b) => b.id !== userId));
  };

  if (state === 'loading') return <div className="page community-page community-settings-page"><Skeleton lines={5} /><Skeleton lines={5} /></div>;
  if (state === 'error') return <div className="page community-page community-settings-page"><Link to="/app/community" className="backlink">← Community</Link><ApiNotice code={code} error={error} onRetry={load} /></div>;

  return (
    <div className="page community-page community-settings-page">
      <div className="pagehead community-head">
        <div>
          <Link to="/app/community" className="backlink">← Community</Link>
          <div className="kicker">COMMUNITY SETTINGS</div>
          <h1>Your profile and privacy</h1>
          <p className="lead">You control what is public. Community features are private by default, and you can change or delete your shared content at any time.</p>
        </div>
        <div className="community-head-actions">
          {profile && profile.displayName && <Link to={`/app/community/u/${profile.userId || user?.id}`} className="btn ghost">View my profile</Link>}
          <Link to="/app/leaderboards" className="btn ghost">Leaderboards</Link>
        </div>
      </div>

      <div className="community-settings-grid">
        <form className="card community-settings-form" onSubmit={save}>
          <div className="cardhead"><h2>Public identity</h2><span className="pill">Only used when you opt in</span></div>
          <label className="field">
            <span>Public display name</span>
            <input type="text" minLength={2} maxLength={30} value={form.displayName} onChange={(e) => set('displayName', e.target.value)} placeholder="e.g. FocusFox" autoComplete="off" />
            <span className="muted small">2 to 30 characters. This is separate from your private account name. Never use your email address.</span>
          </label>
          <label className="field">
            <span>Short bio (optional)</span>
            <textarea rows={3} maxLength={160} value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="What are you working on? Keep it short and friendly." />
            <span className="muted small">{form.bio.length}/160. Shown only when your public profile is on.</span>
          </label>
          <fieldset className="community-fieldset">
            <legend>Profile avatar</legend>
            <div className="avatar-picker" role="radiogroup" aria-label="Choose an avatar">
              {AVATARS.map((a) => (
                <label key={a.id} className={cx('avatar-choice', form.avatar === a.id && 'selected')}>
                  <input type="radio" name="avatar" value={a.id} checked={form.avatar === a.id} onChange={() => set('avatar', a.id)} />
                  <Avatar avatar={a.id} name={a.label} />
                  <span className="avatar-choice-label">{a.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <hr className="community-divider" />
          <h2>Visibility</h2>
          <div className="community-stack">
            <ToggleRow id="set-public-profile" checked={form.publicProfile} onChange={(v) => set('publicProfile', v)} title="Public profile" description="Off by default. Turn on to let members open your profile and see your public posts, bio and badges. Your email and private training data are never shown." />
            <ToggleRow id="set-leaderboard" checked={form.leaderboardOptIn} onChange={(v) => set('leaderboardOptIn', v)} title="Participate in leaderboards" description="Off by default. When on, your validated training results can appear on weekly, monthly and all-time boards under your display name or anonymously. You can still view all leaderboards when this is off." />
            <ToggleRow id="set-leaderboard-anon" checked={form.leaderboardAnonymous} onChange={(v) => set('leaderboardAnonymous', v)} title="Use an anonymous leaderboard identity" description="On leaderboards you appear as “Anonymous Trainer” with no profile link. Your display name is still needed for community posts." />
          </div>

          <hr className="community-divider" />
          <h2>Marketing permission</h2>
          <div className="community-stack">
            <ToggleRow id="set-marketing" checked={form.marketingPermission} onChange={(v) => set('marketingPermission', v)} title="Allow identifiable marketing use" description="Off by default. Turn on only if WiAstro may use your identifiable public posts in advertising or testimonials. Posting in the community never turns this on. You can turn it off at any time." />
            {profile && profile.marketingConsentAt && <p className="muted small">Last marketing consent recorded: {toDateInput(profile.marketingConsentAt)}</p>}
          </div>

          {saveCode || saveError ? <ApiNotice code={saveCode} error={saveError && !saveCode ? saveError : ''} /> : null}
          {notice && <div className="notice" role="status">{notice}</div>}
          <div className="row gap wrap">
            <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
            <Link to="/app/community" className="btn ghost">Back to community</Link>
          </div>
        </form>

        <aside className="community-settings-side">
          <section className="card">
            <div className="cardhead"><h2>Age and policy status</h2><span className="pill">Self-reported</span></div>
            {user && user.ageConfirmed ? (
              <>
                <p className="small"><strong>Age confirmed:</strong> self-reported 18 or older on {toDateInput(user.ageConfirmedAt) || 'recorded date'}. This is a self-confirmation, not independent age or identity verification.</p>
                <p className="muted small">Terms version {user.termsVersion || '—'} accepted {toDateInput(user.termsAcceptedAt) || '—'}.</p>
                <p className="muted small">Privacy version {user.privacyVersion || '—'} accepted {toDateInput(user.privacyAcceptedAt) || '—'}.</p>
                <p className="muted small">WiAstro does not verify government IDs or collect identity documents.</p>
              </>
            ) : (
              <div className="notice"><p className="small">Your age and policy confirmation is incomplete.</p><Link to="/age-confirmation" className="btn primary sm">Confirm age and policies</Link></div>
            )}
          </section>

          <section className="card">
            <div className="cardhead"><h2>Follow requests</h2><span className="muted small">{requests.length}</span></div>
            {requests.length === 0 ? <p className="muted small">No pending follow requests. Follow requests appear here when someone asks to follow a private profile.</p> : (
              <ul className="request-list">
                {requests.map((r) => {
                  const u = r.user || r;
                  return (
                    <li key={u.id || r.id}>
                      <span className="request-person"><Avatar avatar={u.avatar} name={u.displayName} size="sm" /><span><strong>{u.displayName || 'Member'}</strong><span className="muted small"> · {timeAgo(r.createdAt)}</span></span></span>
                      <span className="row gap">
                        <button type="button" className="btn primary sm" onClick={() => answerRequest(u.id, true)}>Accept</button>
                        <button type="button" className="btn ghost sm" onClick={() => answerRequest(u.id, false)}>Decline</button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="cardhead"><h2>Blocked members</h2><span className="muted small">{blocked.length}</span></div>
            {blocked.length === 0 ? <p className="muted small">You have not blocked anyone. Blocking hides posts and comments in both directions and stops follows and reactions.</p> : (
              <ul className="request-list">
                {blocked.map((b) => (
                  <li key={b.id}>
                    <span className="request-person"><Avatar avatar={b.avatar} name={b.displayName} size="sm" /><span><strong>{b.displayName || 'Member'}</strong></span></span>
                    <button type="button" className="btn ghost sm" onClick={() => unblock(b.id)}>Unblock</button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="cardhead"><h2>My reports</h2><span className="muted small">{reports.length}</span></div>
            {reports.length === 0 ? <p className="muted small">You have not reported anything. Use Report on a post, comment, profile or leaderboard entry to ask a moderator to review it.</p> : (
              <ul className="report-history-list">
                {reports.map((r) => (
                  <li key={r.id}>
                    <div className="row between wrap gap"><strong>{REASON_LABEL[r.reason] || r.reason}</strong><StatusPill status={r.status} /></div>
                    <p className="muted small">{[r.targetType, r.targetId].filter(Boolean).join(' · ')} · reported {shortDate(r.createdAt)}</p>
                    {r.resolutionNote && <p className="small">Moderator note: {r.resolutionNote}</p>}
                    {r.resolvedAt && <p className="muted small">Updated {shortDate(r.resolvedAt)}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {sideCode || sideError ? <ApiNotice code={sideCode} error={sideError && !sideCode ? sideError : ''} /> : null}

          <section className="card community-guidelines-card">
            <h2>Community guidelines</h2>
            <p className="muted small">Keep the community focused on training, personal improvement and healthy competition.</p>
            <Link to="/app/community/guidelines" className="link">Read the community guidelines ›</Link>
            <p className="muted small">See also <Link to="/terms" className="link">Terms of Service</Link> and <Link to="/privacy" className="link">Privacy Policy</Link>.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

/* ================= Moderation dashboard ================= */

const ADMIN_ACTION_LABEL = {
  dismiss: 'Dismissed report',
  remove_content: 'Removed content',
  restrict_user: 'Restricted community posting',
  unrestrict_user: 'Removed community restriction',
  suspend_user: 'Suspended account',
  unsuspend_user: 'Reinstated account',
};

export function ModerationPage() {
  const { user } = useApp();
  const isAdmin = canAccessModeration(user);
  const [tab, setTab] = useState('reports');
  const [filter, setFilter] = useState('open');
  const [page, setPage] = useState(1);
  const [reports, setReports] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [actions, setActions] = useState([]);
  const [actionsMore, setActionsMore] = useState(false);
  const [actionsTotal, setActionsTotal] = useState(0);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    const req = ++reqRef.current;
    setState('loading'); setError(''); setCode('');
    const res = tab === 'reports'
      ? await api(`/api/admin/moderation?status=${filter}&page=${page}&limit=20`)
      : await api(`/api/admin/moderation/actions?page=${page}&limit=30`);
    if (req !== reqRef.current) return;
    if (!res.ok) { setState('error'); setError(errText(res, 'Could not load moderation data.')); setCode(errCode(res)); return; }
    if (tab === 'reports') {
      setReports(res.data.reports || []);
      setHasMore(!!res.data.hasMore); setTotal(res.data.total ?? (res.data.reports || []).length);
    } else {
      setActions(res.data.actions || []);
      setActionsMore(!!res.data.hasMore); setActionsTotal(res.data.total ?? (res.data.actions || []).length);
    }
    setState('ready');
  }, [isAdmin, tab, filter, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [tab, filter]);

  const setNote = (id, value) => setNotes((n) => ({ ...n, [id]: value }));

  const runAction = async (report, action) => {
    const id = report.id;
    const labels = { remove_content: 'remove this content', restrict_user: 'restrict this member from posting', unrestrict_user: 'remove the community restriction', suspend_user: 'suspend this account (this signs them out and blocks login)', unsuspend_user: 'reinstate this account', dismiss: 'dismiss this report' };
    if (!window.confirm(`Are you sure you want to ${labels[action] || action}? This is logged in the moderation action history.`)) return;
    setBusyId(id); setActionError(''); setNotice('');
    const res = await api(`/api/admin/moderation/reports/${encodeURIComponent(id)}`, { method: 'POST', body: { action, note: String(notes[id] || '').trim() } });
    setBusyId('');
    if (!res.ok) { setActionError(errText(res, 'Could not complete the moderation action.')); return; }
    setNotice(`Moderation action recorded: ${ADMIN_ACTION_LABEL[action] || action}.`);
    setNote(id, '');
    load();
  };

  if (!isAdmin) {
    return (
      <div className="page community-page moderation-page">
        <div className="card empty community-empty">
          <span className="community-empty-icon" aria-hidden="true"><Icon name="lock" size={26} /></span>
          <h1>Admin access is required</h1>
          <p>This moderation dashboard is only available to administrators.</p>
          <Link to="/app" className="btn primary">Go home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page community-page moderation-page">
      <div className="pagehead community-head">
        <div>
          <div className="kicker">TRUST &amp; SAFETY</div>
          <h1>Moderation dashboard</h1>
          <p className="lead">Review reports, remove content that breaks the community guidelines, restrict accounts and keep a clear action history. Actions are logged.</p>
        </div>
        <div className="community-head-actions">
          <Link to="/app/community" className="btn ghost">Community</Link>
        </div>
      </div>

      <div className="community-feed-tabs moderation-tabs" role="group" aria-label="Moderation sections">
        <button type="button" aria-pressed={tab === 'reports'} className={cx('community-tab', tab === 'reports' && 'active')} onClick={() => setTab('reports')}>Reports</button>
        <button type="button" aria-pressed={tab === 'actions'} className={cx('community-tab', tab === 'actions' && 'active')} onClick={() => setTab('actions')}>Action history</button>
      </div>

      {notice && <div className="notice" role="status">{notice}</div>}
      {actionError && <div className="error" role="alert">{actionError}</div>}

      {tab === 'reports' && (
        <div className="moderation-filter-row" role="group" aria-label="Filter reports by status">
          {['open', 'resolved', 'dismissed', 'all'].map((f) => (
            <button key={f} type="button" className={cx('filter-chip', filter === f && 'active')} aria-pressed={filter === f} onClick={() => setFilter(f)}>{STATUS_LABEL[f] || f}</button>
          ))}
          <span className="muted small">{total} {total === 1 ? 'report' : 'reports'}</span>
        </div>
      )}

      {state === 'loading' && <div className="community-stack"><Skeleton lines={5} /><Skeleton lines={4} /></div>}
      {state === 'error' && <ApiNotice code={code} error={error} onRetry={load} />}

      {state === 'ready' && tab === 'reports' && (
        reports.length === 0 ? (
          <div className="card empty community-empty"><span className="community-empty-icon" aria-hidden="true"><Icon name="flag" size={26} /></span><h2>No reports in this view</h2><p>When members report a post, comment, profile or leaderboard entry, it appears here for review.</p></div>
        ) : (
          <div className="community-feed-list">
            {reports.map((r) => {
              const targetUser = r.targetUser || {};
              const preview = r.preview || {};
              const openReport = r.status === 'open' || r.status === 'hidden';
              const isRestricted = !!targetUser.communitySuspended;
              const isSuspended = targetUser.accountStatus === 'suspended';
              return (
                <article key={r.id} className="card moderation-report">
                  <header className="moderation-report-head">
                    <div>
                      <div className="row gap wrap"><strong>{REASON_LABEL[r.reason] || r.reason || 'Report'}</strong><StatusPill status={r.status} /></div>
                      <p className="muted small">Report #{r.id} · {r.targetType} #{r.targetId} · reported {timeAgo(r.createdAt)}</p>
                    </div>
                    {r.details && <p className="moderation-details">“{r.details}”</p>}
                  </header>
                  <dl className="moderation-meta">
                    <div><dt>Reporter</dt><dd>{r.reporter ? `${r.reporter.displayName || 'Member'} · ${r.reporter.email || 'email unavailable'}` : 'Deleted or unavailable account'}</dd></div>
                    <div><dt>Target account</dt><dd>{targetUser.name || 'Unknown'} · {targetUser.email || 'no email'} {targetUser.ageConfirmed ? '· age self-confirmed' : '· age unconfirmed'}{isRestricted ? ' · community restricted' : ''}{isSuspended ? ' · account suspended' : ''}</dd></div>
                    <div><dt>Reported content</dt><dd><span className="pill">{preview.kind || r.targetType}</span> {preview.authorDisplayName ? `by ${preview.authorDisplayName}` : ''} {preview.status ? `· status: ${preview.status}` : ''}</dd></div>
                  </dl>
                  {preview.text && <blockquote className="moderation-preview">{preview.text}</blockquote>}
                  {r.resolutionNote && <p className="small"><strong>Resolution note:</strong> {r.resolutionNote}</p>}
                  {openReport && (
                    <div className="moderation-actions">
                      <label className="field">
                        <span>Moderator note (optional, shared in status where appropriate)</span>
                        <input type="text" maxLength={300} value={notes[r.id] || ''} onChange={(e) => setNote(r.id, e.target.value)} placeholder="Short reason or note for the action log." />
                      </label>
                      <div className="row gap wrap">
                        <button type="button" className="btn ghost sm" onClick={() => runAction(r, 'dismiss')} disabled={busyId === r.id}>Dismiss report</button>
                        {(r.targetType === 'post' || r.targetType === 'comment') && <button type="button" className="btn primary sm" onClick={() => runAction(r, 'remove_content')} disabled={busyId === r.id}>Remove content</button>}
                        {!isRestricted && r.targetUserId && <button type="button" className="btn ghost sm" onClick={() => runAction(r, 'restrict_user')} disabled={busyId === r.id}>Restrict community</button>}
                        {isRestricted && r.targetUserId && <button type="button" className="btn ghost sm" onClick={() => runAction(r, 'unrestrict_user')} disabled={busyId === r.id}>Remove restriction</button>}
                        {!isSuspended && r.targetUserId && <button type="button" className="btn ghost sm danger-outline" onClick={() => runAction(r, 'suspend_user')} disabled={busyId === r.id}>Suspend account</button>}
                        {isSuspended && r.targetUserId && <button type="button" className="btn ghost sm" onClick={() => runAction(r, 'unsuspend_user')} disabled={busyId === r.id}>Reinstate account</button>}
                      </div>
                      <p className="muted small">Removing content hides it from the community and logs the action. Suspending an account blocks login and signs out active sessions; the member can appeal by email within 30 days.</p>
                    </div>
                  )}
                </article>
              );
            })}
            <div className="leaderboard-pagination">
              <button type="button" className="btn ghost sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Previous</button>
              <span className="muted small">Page {page}</span>
              <button type="button" className="btn ghost sm" onClick={() => setPage((p) => p + 1)} disabled={!hasMore}>Next</button>
            </div>
          </div>
        )
      )}

      {state === 'ready' && tab === 'actions' && (
        actions.length === 0 ? (
          <div className="card empty community-empty"><h2>No moderation actions yet</h2><p>Every removal, restriction, suspension or dismissal is recorded here with the moderator and reason.</p></div>
        ) : (
          <div className="community-stack">
            <p className="muted small">{actionsTotal} logged {actionsTotal === 1 ? 'action' : 'actions'}</p>
            <div className="card moderation-log">
              <div className="moderation-log-wrap">
                <table className="leaderboard-table">
                  <caption className="sr-only">Moderation action history</caption>
                  <thead><tr><th scope="col">When</th><th scope="col">Moderator</th><th scope="col">Action</th><th scope="col">Target</th><th scope="col">Reason / note</th></tr></thead>
                  <tbody>
                    {actions.map((a) => (
                      <tr key={a.id}>
                        <td>{shortDate(a.createdAt)}</td>
                        <td>{a.moderator ? `${a.moderator.name || 'Admin'} (${a.moderator.email || '—'})` : 'System'}</td>
                        <td><strong>{ADMIN_ACTION_LABEL[a.action] || a.action}</strong></td>
                        <td>{a.targetType} #{a.targetId}{a.targetUserId ? ` · user ${a.targetUserId}` : ''}</td>
                        <td>{[a.reason, a.note].filter(Boolean).join(' — ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="leaderboard-pagination">
              <button type="button" className="btn ghost sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Previous</button>
              <span className="muted small">Page {page}</span>
              <button type="button" className="btn ghost sm" onClick={() => setPage((p) => p + 1)} disabled={!actionsMore}>Next</button>
            </div>
          </div>
        )
      )}
    </div>
  );
}

/* ================= Guidelines ================= */

export function CommunityGuidelinesPage() {
  return (
    <div className="page community-page community-guidelines-page">
      <Link to="/app/community" className="backlink">← Community</Link>
      <div className="pagehead">
        <div className="kicker">COMMUNITY GUIDELINES</div>
        <h1>A healthy place to train together</h1>
        <p className="lead">WiAstro Community is for adults aged 18 and older. Keep it focused on brain training, personal improvement and healthy competition.</p>
      </div>

      <div className="community-guidelines-grid">
        <section className="card">
          <h2>Be kind and respectful</h2>
          <ul className="guideline-list">
            <li>No harassment, bullying, threats or targeting another person.</li>
            <li>No hate or discrimination.</li>
            <li>No explicit sexual material, violence or encouragement of illegal activity.</li>
            <li>No impersonating another person or organization.</li>
          </ul>
        </section>
        <section className="card">
          <h2>Keep it honest and on topic</h2>
          <ul className="guideline-list">
            <li>No spam, unauthorized advertising or repetitive posting.</li>
            <li>No deceptive or misleading medical claims. WiAstro is training, not medicine or a diagnosis.</li>
            <li>No fraudulent content or manipulation of scores. Rankings use validated training results only.</li>
            <li>Share only your own real results and milestones. Do not fabricate achievements.</li>
          </ul>
        </section>
        <section className="card">
          <h2>Protect privacy</h2>
          <ul className="guideline-list">
            <li>Never post another person's private information, including email addresses, addresses, phone numbers or assessment results.</li>
            <li>Only what you explicitly choose to share becomes public. Your email, private assessments and full training history stay private.</li>
            <li>Community features do not provide private member-to-member messaging, and members cannot see each other's detailed training histories.</li>
            <li>Posting does not give WiAstro marketing permission. Identifiable testimonials need separate, explicit consent.</li>
          </ul>
        </section>
        <section className="card">
          <h2>Respect ownership and the law</h2>
          <ul className="guideline-list">
            <li>Do not infringe copyright, trademark or other intellectual property rights.</li>
            <li>Free members assign ownership of content they voluntarily publish, as explained in the Terms of Service. Premium members keep ownership and grant WiAstro a license to host and display their content.</li>
            <li>Do not publish unlawful, abusive or fraudulent content.</li>
            <li>You can edit or delete your posts and comments, and delete your account at any time.</li>
          </ul>
        </section>
        <section className="card">
          <h2>Report, block and moderation</h2>
          <ul className="guideline-list">
            <li>Use Report on a post, comment, profile or leaderboard entry to ask a moderator to review it. Reports are private from the reported member.</li>
            <li>Use Block to hide a member's content and stop them interacting with you. You can unblock in Community settings.</li>
            <li>We may review, restrict, remove or hide content that breaks these guidelines or creates a safety risk. Suspicious leaderboard scores may be hidden while reviewed.</li>
            <li>Content removal does not automatically suspend an account. We may notify the affected member by email when reasonably possible, with the reason and appeal instructions.</li>
            <li>Appeals can be sent to <a href="mailto:support@wiastro.com" className="link">support@wiastro.com</a> within 30 days. We aim to respond within 30 days.</li>
          </ul>
        </section>
        <section className="card">
          <h2>Your controls</h2>
          <p className="muted">Community features are off by default for public display. You can turn your public profile on or off, opt in or out of leaderboards, choose an anonymous leaderboard identity, change your display name, manage follow requests and reports, and delete your posts at any time.</p>
          <div className="row gap wrap">
            <Link to="/app/community/settings" className="btn primary sm">Privacy settings</Link>
            <Link to="/app/community" className="btn ghost sm">Back to community</Link>
            <Link to="/terms" className="btn ghost sm">Terms of Service</Link>
            <Link to="/privacy" className="btn ghost sm">Privacy Policy</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

/* End of Phase 9 community pages. */
