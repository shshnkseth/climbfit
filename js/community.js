/* ===================================================================
   ClimbFit Community — MVP Forum, Progress Logs, Blogs & Users
   LocalStorage-backed client state + seeded community data
   =================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'cf_community_state_v3';

  const CIRCLE_META = {
    progress: { label: 'Progress & Sends', shortLabel: 'Climb Log', tagClass: 'tag-cyan' },
    training: { label: 'Training & Routes', shortLabel: 'Training', tagClass: 'tag-purple' },
    hardware: { label: 'Board & App Q&A', shortLabel: 'Question', tagClass: 'tag-yellow' },
    blogs: { label: 'Blogs & Stories', shortLabel: 'Blog', tagClass: 'tag-pink' },
    facilities: { label: 'Gyms & Schools', shortLabel: 'Gyms', tagClass: 'tag-cyan' }
  };

  const DISCOVER_USERS = [
    {
      id: 'anind',
      name: 'Anind S.',
      handle: '@anind',
      role: 'ClimbFit Team',
      badgeClass: '',
      location: 'Bengaluru · Founder',
      board: 'Standard Wall L',
      avatarClass: 'avatar-cyan',
      sends: 2
    },
    {
      id: 'rohan',
      name: 'Rohan Kulkarni',
      handle: '@rohan_sets',
      role: 'Route Setter',
      badgeClass: 'role-setter',
      location: 'Pune · Size M',
      board: 'Standard Wall M',
      avatarClass: 'avatar-purple',
      sends: 4
    }
  ];

  const SEED_POSTS = [
    {
      id: 'post-welcome-1',
      type: 'thread',
      circle: 'training',
      pinned: true,
      authorId: 'anind',
      authorName: 'Anind S.',
      authorHandle: '@anind',
      authorRole: 'ClimbFit Team',
      authorBadgeClass: '',
      avatarClass: 'avatar-cyan',
      createdAt: Date.now() - 1000 * 60 * 60 * 3,
      title: 'Welcome to ClimbFit Community — introduce yourself & your climbing goals!',
      body: 'We built this space for climbers, PE coaches, and gym owners across India to share route beta, log training sessions, and ask questions about the Standard Wall or mobile app.\n\nDrop a quick intro or share what grade or drill you are working on this week.',
      tags: ['welcome', 'beta', 'standard-wall'],
      upvotes: 5,
      replies: [
        {
          id: 'rep-1',
          authorName: 'Rohan Kulkarni',
          authorHandle: '@rohan_sets',
          createdAt: Date.now() - 1000 * 60 * 60 * 1,
          text: 'Excited to share some Size M endurance circuits here soon. Looking forward to seeing everyone’s progress logs!'
        }
      ]
    },
    {
      id: 'post-progress-1',
      type: 'progress',
      circle: 'progress',
      authorId: 'rohan',
      authorName: 'Rohan Kulkarni',
      authorHandle: '@rohan_sets',
      authorRole: 'Route Setter',
      authorBadgeClass: 'role-setter',
      avatarClass: 'avatar-purple',
      createdAt: Date.now() - 1000 * 60 * 60 * 8,
      title: 'Clean evening session on "Monsoon Crimp Traverse" (V3, 25°)',
      body: 'Used 1-tap Mirror mode in the app to climb the same problem on both left and right leads. Great way to spot side-to-side shoulder imbalances early in a training block.',
      image: 'assets/images/climbfit-female-climber-board.jpg',
      tags: ['size-m', 'mirror-mode', 'progress'],
      progress: {
        grade: 'V3',
        board: 'Size M (12×12)',
        angle: '25° Overhang',
        milestone: 'First mirrored send'
      },
      upvotes: 4,
      replies: []
    },
    {
      id: 'post-blog-1',
      type: 'blog',
      circle: 'blogs',
      authorId: 'anind',
      authorName: 'Anind S.',
      authorHandle: '@anind',
      authorRole: 'ClimbFit Team',
      authorBadgeClass: '',
      avatarClass: 'avatar-cyan',
      createdAt: Date.now() - 1000 * 60 * 60 * 24,
      title: 'Inside ClimbFit\'s Hardware Lab: Building India\'s First Modular Smart Climbing Wall',
      body: 'Why we chose 18mm Boiling Water Proof (BWP) hardwood ply over imported birch, engineered sealed optical hold casings, and built sub-30ms offline BLE 5.2 sync for reliable sessions without gym Wi-Fi.\n\nRead the full technical note on how our parallel distribution manifold keeps every hold reliably lit.',
      image: 'assets/images/hero-climbfit-board.jpg',
      tags: ['engineering', 'hardware-lab', 'blog'],
      blogUrl: 'blog.html',
      readTime: '6 min read',
      upvotes: 6,
      replies: []
    }
  ];

  const DEFAULT_PROFILE = {
    name: 'Guest Climber',
    email: '',
    handle: '@climber',
    board: 'Standard Wall M',
    avatarClass: 'avatar-cyan'
  };

  function getInitials(name) {
    const parts = String(name || 'GC').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'GC';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRelativeTime(ts) {
    const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    const min = Math.floor(diffSec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const day = Math.floor(hr / 24);
    if (day < 7) return `${day}d ago`;
    return new Date(ts).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          signedIn: Boolean(parsed.signedIn),
          profile: { ...DEFAULT_PROFILE, ...(parsed.profile || {}) },
          posts: Array.isArray(parsed.posts) && parsed.posts.length ? parsed.posts : [...SEED_POSTS],
          upvotedIds: Array.isArray(parsed.upvotedIds) ? parsed.upvotedIds : [],
          savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
          followingIds: Array.isArray(parsed.followingIds) ? parsed.followingIds : []
        };
      }
    } catch (_) {
      // Fall back cleanly if localStorage is unavailable or malformed
    }
    return {
      signedIn: false,
      profile: { ...DEFAULT_PROFILE },
      posts: [...SEED_POSTS],
      upvotedIds: [],
      savedIds: [],
      followingIds: []
    };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore quota errors
    }
  }

  const state = loadState();
  let activeCircle = 'all';
  let activeSort = 'latest';
  let searchQuery = '';
  let activeUserId = null;
  let activeTag = null;
  let activeModalPostId = null;
  let pendingInlineSubmit = false;
  let pendingReply = null;
  let includeClimbStats = false;
  let composeCircle = 'training';
  let toastTimer = null;

  const DYNAMIC_PLACEHOLDERS = [
    'Share something...',
    'Share a V3 send or route beta...',
    'Ask a question about the board or app...',
    'Log a 25° mirror session update...'
  ];

  // DOM Elements
  const feedEl = document.getElementById('community-feed');
  const leaderboardEl = document.getElementById('weekly-leaderboard-list');
  const searchInput = document.getElementById('community-search');
  const filterIndicatorEl = document.getElementById('active-filter-indicator');
  const toastEl = document.getElementById('cf-toast');

  const inlineComposer = document.getElementById('inline-composer');
  const inlineBodyInput = document.getElementById('inline-body');
  const inlineProgressStrip = document.getElementById('inline-progress-strip');
  const composeTypePills = document.querySelectorAll('.compose-type-pill');

  const feedSortSelect = document.getElementById('feed-sort-select');
  const threadModal = document.getElementById('thread-modal');
  const threadModalBody = document.getElementById('thread-modal-body');

  const profileModal = document.getElementById('profile-modal');
  const profileForm = document.getElementById('profile-editor-form');

  if (!feedEl) return;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  function openModal(modal) {
    if (!modal) return;
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  function renderProfileSidebar() {
    const inlineAvatar = document.getElementById('inline-avatar');
    if (inlineAvatar) {
      inlineAvatar.textContent = getInitials(state.signedIn ? state.profile.name : 'Guest Climber');
    }

    const authStatusBtn = document.getElementById('auth-status-btn');
    if (authStatusBtn) {
      authStatusBtn.textContent = state.signedIn
        ? `${state.profile.name} · Profile`
        : 'Join / Sign in';
    }
  }

  function openJoinOrProfileModal(isEditing = false) {
    if (!profileModal) return;
    const titleEl = document.getElementById('profile-modal-title');
    const descEl = document.getElementById('profile-modal-desc');
    const submitBtn = document.getElementById('profile-submit-btn');
    const signOutBtn = document.getElementById('sign-out-btn');

    const showEdit = isEditing && state.signedIn;
    if (titleEl) titleEl.textContent = showEdit ? 'Edit Climber Profile' : 'Join ClimbFit Community';
    if (descEl) {
      descEl.textContent = showEdit
        ? 'Update how your name and home wall appear on your posts.'
        : 'Sign in with your name and email to start posting threads, sharing sends, and replying.';
    }
    if (submitBtn) submitBtn.textContent = showEdit ? 'Save Profile' : 'Join & Continue →';
    if (signOutBtn) signOutBtn.hidden = !state.signedIn;

    document.getElementById('profile-name').value = state.signedIn ? state.profile.name : '';
    document.getElementById('profile-email').value = state.signedIn ? (state.profile.email || '') : '';
    document.getElementById('profile-handle').value = state.signedIn ? state.profile.handle : '';
    document.getElementById('profile-board').value = state.profile.board || 'Standard Wall M';
    openModal(profileModal);
  }

  function renderStatsAndCircleCounts() {
    const totalEl = document.getElementById('stat-total-threads');
    const sendsEl = document.getElementById('stat-total-sends');
    const usersEl = document.getElementById('stat-total-users');

    if (totalEl) totalEl.textContent = String(state.posts.length);
    if (sendsEl) sendsEl.textContent = String(state.posts.filter(p => p.type === 'progress').length);
    if (usersEl) usersEl.textContent = String(DISCOVER_USERS.length + (state.posts.some(p => p.authorId === 'me') ? 1 : 0));

    document.querySelectorAll('[data-count-circle]').forEach(badge => {
      const key = badge.getAttribute('data-count-circle');
      const count = key === 'all'
        ? state.posts.length
        : state.posts.filter(p => p.circle === key).length;
      badge.textContent = String(count);
    });
  }

  function renderWeeklyLeaderboard() {
    if (!leaderboardEl) return;

    const entries = DISCOVER_USERS.map(user => ({
      id: user.id,
      name: user.name,
      sub: user.location,
      avatarClass: user.avatarClass,
      climbs: user.sends + state.posts.filter(p => p.authorId === user.id && p.type === 'progress' && !p.id.startsWith('post-progress-1')).length
    }));

    const myClimbs = state.posts.filter(p => p.authorId === 'me' && p.type === 'progress').length;
    if (myClimbs > 0) {
      entries.push({
        id: 'me',
        name: state.profile.name + ' (You)',
        sub: state.profile.board,
        avatarClass: state.profile.avatarClass,
        climbs: myClimbs
      });
    }

    entries.sort((a, b) => b.climbs - a.climbs);

    leaderboardEl.innerHTML = entries.map((entry, idx) => {
      const rank = idx + 1;
      const rankClass = rank <= 3 ? `rank-${rank}` : '';
      return `
        <button type="button" class="leaderboard-row" data-filter-user="${escapeHtml(entry.id)}" title="Filter posts by ${escapeHtml(entry.name)}">
          <span class="leaderboard-left">
            <span class="leaderboard-rank ${rankClass}">${rank}</span>
            <span class="user-avatar avatar-sm ${escapeHtml(entry.avatarClass)}" aria-hidden="true">${escapeHtml(getInitials(entry.name.replace(' (You)', '')))}</span>
            <span class="leaderboard-user-text">
              <span class="leaderboard-user-name">${escapeHtml(entry.name)}</span>
              <span class="leaderboard-user-sub">${escapeHtml(entry.sub)}</span>
            </span>
          </span>
          <span class="leaderboard-score">
            <span class="leaderboard-score-num">${entry.climbs}</span>
            <span class="leaderboard-score-unit">${entry.climbs === 1 ? 'climb' : 'climbs'}</span>
          </span>
        </button>
      `;
    }).join('');
  }

  function renderActiveFilterIndicator() {
    if (!filterIndicatorEl) return;
    const chips = [];
    if (activeUserId) {
      const userObj = DISCOVER_USERS.find(u => u.id === activeUserId);
      const label = userObj ? userObj.name : state.profile.name;
      chips.push(`
        <span class="active-filter-chip">
          Climber: ${escapeHtml(label)}
          <button type="button" data-clear-user aria-label="Clear climber filter">×</button>
        </span>
      `);
    }
    if (activeTag) {
      chips.push(`
        <span class="active-filter-chip">
          #${escapeHtml(activeTag)}
          <button type="button" data-clear-tag aria-label="Clear tag filter">×</button>
        </span>
      `);
    }
    filterIndicatorEl.innerHTML = chips.join(' ');
  }

  function getFilteredPosts() {
    let list = [...state.posts];

    if (activeCircle !== 'all') {
      list = list.filter(p => p.circle === activeCircle);
    }
    if (activeUserId) {
      list = list.filter(p => p.authorId === activeUserId);
    }
    if (activeTag) {
      list = list.filter(p => Array.isArray(p.tags) && p.tags.includes(activeTag));
    }
    if (activeSort === 'progress') {
      list = list.filter(p => p.type === 'progress');
    } else if (activeSort === 'saved') {
      list = list.filter(p => state.savedIds.includes(p.id));
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p => {
        const haystack = [
          p.title,
          p.body,
          p.authorName,
          p.authorHandle,
          (p.tags || []).join(' '),
          p.progress ? `${p.progress.grade} ${p.progress.board} ${p.progress.angle}` : ''
        ].join(' ').toLowerCase();
        return haystack.includes(q);
      });
    }

    if (activeSort === 'top') {
      list.sort((a, b) => {
        const aScore = a.upvotes + (state.upvotedIds.includes(a.id) ? 1 : 0);
        const bScore = b.upvotes + (state.upvotedIds.includes(b.id) ? 1 : 0);
        return bScore - aScore;
      });
    } else {
      list.sort((a, b) => b.createdAt - a.createdAt);
    }

    return list;
  }

  function renderProgressMetrics(progress) {
    if (!progress) return '';
    return `
      <div class="progress-metrics" aria-label="Session progress details">
        <span class="progress-metric-pill">Grade <strong class="progress-metric-val">${escapeHtml(progress.grade)}</strong></span>
        <span class="progress-metric-pill">Board <strong class="progress-metric-val">${escapeHtml(progress.board)}</strong></span>
        <span class="progress-metric-pill">Angle <strong>${escapeHtml(progress.angle)}</strong></span>
        ${progress.milestone ? `<span class="progress-metric-pill">Milestone <strong>${escapeHtml(progress.milestone)}</strong></span>` : ''}
      </div>
    `;
  }

  function renderFeed() {
    renderActiveFilterIndicator();
    const posts = getFilteredPosts();

    if (!posts.length) {
      feedEl.innerHTML = `
        <div class="empty-state">
          <p style="font-weight:600;color:var(--text);margin-bottom:0.35rem;">Be the first to start a thread here</p>
          <p style="font-size:0.86rem;margin-bottom:1rem;">Share your climb, ask a setup question, or log your first board session.</p>
          <button type="button" class="btn btn-primary" data-focus-composer style="padding:0.5rem 1.15rem;font-size:0.85rem;">Write a Post ↑</button>
        </div>
      `;
      return;
    }

    feedEl.innerHTML = posts.map(post => {
      const circleInfo = CIRCLE_META[post.circle] || { label: 'Community', shortLabel: 'Post', tagClass: 'tag-cyan' };
      const isUpvoted = state.upvotedIds.includes(post.id);
      const isSaved = state.savedIds.includes(post.id);
      const upvoteCount = post.upvotes + (isUpvoted ? 1 : 0);
      const replyCount = Array.isArray(post.replies) ? post.replies.length : 0;
      const truncatedBody = post.body.length > 260 ? `${post.body.slice(0, 260).trim()}…` : post.body;
      const isPinned = Boolean(post.pinned || post.id === 'post-welcome-1');
      const customTags = post.authorId === 'me' && Array.isArray(post.tags) ? post.tags.slice(0, 2) : [];

      return `
        <article class="thread-card" data-post-id="${escapeHtml(post.id)}">
          <div class="thread-badges-row">
            ${isPinned ? '<span class="post-badge post-badge-pinned">📌 Pinned</span>' : ''}
            <span class="post-badge post-badge-topic badge-${escapeHtml(post.circle || 'training')}">${escapeHtml(circleInfo.shortLabel || circleInfo.label)}</span>
            ${customTags.map(tag => `<button type="button" class="post-badge post-badge-tag" data-filter-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`).join('')}
          </div>

          <header class="thread-card-head">
            <div class="thread-author">
              <div class="user-avatar avatar-sm ${escapeHtml(post.avatarClass || 'avatar-cyan')}" aria-hidden="true">
                ${escapeHtml(getInitials(post.authorName))}
              </div>
              <div class="thread-author-meta">
                <div class="thread-author-name-row">
                  <button type="button" class="thread-author-name" data-filter-user="${escapeHtml(post.authorId)}">
                    ${escapeHtml(post.authorName)}
                  </button>
                </div>
                <span class="thread-submeta">${escapeHtml(post.authorHandle)} · ${escapeHtml(formatRelativeTime(post.createdAt))}</span>
              </div>
            </div>
          </header>

          <h3 class="thread-title" data-open-thread="${escapeHtml(post.id)}">${escapeHtml(post.title)}</h3>
          ${post.body && post.body.trim() !== post.title.trim() ? `<p class="thread-body">${escapeHtml(truncatedBody)}</p>` : ''}

          ${post.type === 'progress' ? renderProgressMetrics(post.progress) : ''}

          ${post.image ? `
            <div class="thread-media-wrap" data-open-thread="${escapeHtml(post.id)}">
              <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy">
            </div>
          ` : ''}

          <footer class="thread-actions">
            <div class="thread-actions-left">
              <button type="button" class="action-pill" data-open-thread="${escapeHtml(post.id)}" aria-label="Replies (${replyCount})">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                <span>${replyCount}</span>
              </button>
              <button type="button" class="action-pill ${isUpvoted ? 'is-active' : ''}" data-upvote-post="${escapeHtml(post.id)}" aria-pressed="${isUpvoted}" aria-label="Upvote (${upvoteCount})">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="${isUpvoted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>
                <span>${upvoteCount}</span>
              </button>
              <button type="button" class="action-pill ${isSaved ? 'is-saved' : ''}" data-save-post="${escapeHtml(post.id)}" aria-pressed="${isSaved}" aria-label="${isSaved ? 'Saved' : 'Save'}">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
              </button>
              <button type="button" class="action-pill" data-share-post="${escapeHtml(post.id)}" aria-label="Share post">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
              </button>
              ${post.authorId === 'me' ? `
                <button type="button" class="action-pill btn-danger-ghost" data-delete-post="${escapeHtml(post.id)}" style="margin-left:auto;">Delete</button>
              ` : ''}
            </div>
          </footer>
        </article>
      `;
    }).join('');
  }

  function renderThreadModal(postId) {
    const post = state.posts.find(p => p.id === postId);
    if (!post || !threadModalBody) return;
    activeModalPostId = postId;

    const circleInfo = CIRCLE_META[post.circle] || { label: 'Community', tagClass: 'tag-cyan' };
    const isUpvoted = state.upvotedIds.includes(post.id);
    const upvoteCount = post.upvotes + (isUpvoted ? 1 : 0);
    const replies = Array.isArray(post.replies) ? post.replies : [];

    threadModalBody.innerHTML = `
      <div style="display:flex;align-items:center;gap:0.65rem;margin-bottom:0.85rem;padding-right:2rem;flex-wrap:wrap;">
        <span class="thread-circle-label">${escapeHtml(circleInfo.label)}</span>
        <span style="font-size:0.8rem;color:var(--text-muted);">· ${escapeHtml(formatRelativeTime(post.createdAt))}</span>
      </div>

      <h2 style="font-family:var(--font-display);font-size:1.45rem;font-weight:700;line-height:1.3;margin-bottom:0.75rem;color:var(--text);">
        ${escapeHtml(post.title)}
      </h2>

      <div class="thread-author" style="margin-bottom:1rem;">
        <div class="user-avatar avatar-sm ${escapeHtml(post.avatarClass || 'avatar-cyan')}" aria-hidden="true">
          ${escapeHtml(getInitials(post.authorName))}
        </div>
        <div class="thread-author-meta">
          <div class="thread-author-name-row">
            <span style="font-weight:600;font-size:0.9rem;color:var(--text);">${escapeHtml(post.authorName)}</span>
          </div>
          <span class="thread-submeta">${escapeHtml(post.authorHandle)}</span>
        </div>
      </div>

      ${post.type === 'progress' ? renderProgressMetrics(post.progress) : ''}

      ${post.image ? `
        <div class="thread-media-wrap" style="max-height:320px;cursor:default;">
          <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" style="height:auto;max-height:320px;">
        </div>
      ` : ''}

      <div style="color:var(--text-muted);font-size:0.95rem;line-height:1.72;white-space:pre-line;margin-bottom:1rem;">
        ${escapeHtml(post.body)}
      </div>

      <div style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap;">
        <button type="button" class="action-pill ${isUpvoted ? 'is-active' : ''}" data-upvote-post="${escapeHtml(post.id)}">
          ▲ Upvote (${upvoteCount})
        </button>
        ${post.blogUrl ? `<a href="${escapeHtml(post.blogUrl)}" class="action-pill" style="color:var(--accent-cyan);">Open Full Blog Page →</a>` : ''}
      </div>

      <div class="replies-wrap">
        <h3 style="font-family:var(--font-display);font-size:0.98rem;font-weight:700;margin-bottom:0.75rem;">
          Replies (${replies.length})
        </h3>
        <div id="modal-replies-list">
          ${replies.length ? replies.map(r => `
            <div class="reply-item">
              <div class="reply-head">
                <span class="reply-author">${escapeHtml(r.authorName)} <span style="font-weight:400;color:var(--text-muted);font-size:0.76rem;">${escapeHtml(r.authorHandle || '')}</span></span>
                <span class="reply-time">${escapeHtml(formatRelativeTime(r.createdAt))}</span>
              </div>
              <p class="reply-text">${escapeHtml(r.text)}</p>
            </div>
          `).join('') : '<p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:0.85rem;">No replies yet. Be the first to respond!</p>'}
        </div>

        <form id="thread-reply-form" style="margin-top:0.85rem;">
          <div class="cf-field" style="margin-bottom:0.6rem;">
            <label for="reply-input">${state.signedIn ? `Add a reply as ${escapeHtml(state.profile.name)}` : 'Add a reply (sign in required)'}</label>
            <textarea id="reply-input" rows="2" required maxlength="600" placeholder="Share beta, encouragement, or setup advice..."></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary" style="padding:0.45rem 1.15rem;font-size:0.84rem;">Post Reply →</button>
          </div>
        </form>
      </div>
    `;

    openModal(threadModal);
  }

  function refreshAll() {
    renderProfileSidebar();
    renderStatsAndCircleCounts();
    renderWeeklyLeaderboard();
    renderFeed();
  }

  function syncComposePills() {
    composeTypePills.forEach(btn => {
      const target = btn.getAttribute('data-compose-circle');
      btn.classList.toggle('is-active', target === composeCircle);
    });
    includeClimbStats = composeCircle === 'progress';
    if (inlineProgressStrip) {
      if (includeClimbStats) {
        inlineProgressStrip.removeAttribute('hidden');
      } else {
        inlineProgressStrip.setAttribute('hidden', '');
      }
    }
  }

  function syncFilterControls() {
    document.querySelectorAll('.circle-btn, .filter-pill-btn').forEach(b => {
      const isMatch = (b.getAttribute('data-circle') || 'all') === activeCircle;
      b.classList.toggle('active', isMatch);
      if (b.hasAttribute('aria-selected')) {
        b.setAttribute('aria-selected', String(isMatch));
      }
    });
    if (feedSortSelect) feedSortSelect.value = activeSort;
  }

  // Circle click handlers (Left sidebar + Horizontal Filter Pills)
  document.querySelectorAll('.circle-btn, .filter-pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCircle = btn.getAttribute('data-circle') || 'all';
      syncFilterControls();
      renderFeed();
    });
  });

  if (feedSortSelect) {
    feedSortSelect.addEventListener('change', (e) => {
      activeSort = e.target.value || 'latest';
      syncFilterControls();
      renderFeed();
    });
  }

  // Live search
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderFeed();
    });
  }

  // Compose quick-type pills & rotating dynamic placeholder
  composeTypePills.forEach(btn => {
    btn.addEventListener('click', () => {
      composeCircle = btn.getAttribute('data-compose-circle') || 'training';
      syncComposePills();
      if (inlineBodyInput) inlineBodyInput.focus();
    });
  });

  if (inlineBodyInput) {
    let phIndex = 0;
    setInterval(() => {
      if (document.activeElement === inlineBodyInput || inlineBodyInput.value.trim()) return;
      phIndex = (phIndex + 1) % DYNAMIC_PLACEHOLDERS.length;
      inlineBodyInput.setAttribute('placeholder', DYNAMIC_PLACEHOLDERS[phIndex]);
    }, 3400);

    inlineBodyInput.addEventListener('input', () => {
      inlineBodyInput.style.height = 'auto';
      inlineBodyInput.style.height = `${Math.min(inlineBodyInput.scrollHeight, 200)}px`;
    });

    inlineBodyInput.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && inlineComposer) {
        e.preventDefault();
        inlineComposer.requestSubmit();
      }
    });
  }

  function publishInlinePost() {
    const body = inlineBodyInput ? inlineBodyInput.value.trim() : '';
    if (!body) {
      showToast('Write a quick note before posting');
      if (inlineBodyInput) inlineBodyInput.focus();
      return;
    }

    const firstSentence = body.split('\n')[0].trim();
    const title = firstSentence.length > 90 ? firstSentence.slice(0, 88).trim() + '…' : firstSentence;

    const extractedTags = Array.from(
      new Set(
        (body.match(/#([a-z0-9_-]{2,24})/gi) || [])
          .map(t => t.slice(1).toLowerCase())
      )
    ).slice(0, 4);

    const circle = composeCircle || 'training';
    const mode = includeClimbStats || circle === 'progress' ? 'progress' : 'thread';

    const newPost = {
      id: 'post-' + Date.now(),
      type: mode,
      circle,
      authorId: 'me',
      authorName: state.profile.name,
      authorHandle: state.profile.handle,
      avatarClass: state.profile.avatarClass,
      createdAt: Date.now(),
      title,
      body,
      tags: extractedTags,
      upvotes: 1,
      replies: []
    };

    if (includeClimbStats) {
      newPost.progress = {
        grade: document.getElementById('inline-grade').value,
        board: document.getElementById('inline-board').value,
        angle: document.getElementById('inline-angle').value,
        milestone: document.getElementById('inline-milestone').value.trim() || 'Session logged'
      };
    }

    state.posts.unshift(newPost);
    state.upvotedIds.push(newPost.id);
    saveState();

    if (inlineComposer) {
      inlineComposer.reset();
    }
    if (inlineBodyInput) {
      inlineBodyInput.style.height = '';
    }
    composeCircle = 'training';
    syncComposePills();

    activeCircle = 'all';
    activeUserId = null;
    activeTag = null;
    activeSort = 'latest';
    syncFilterControls();

    refreshAll();
    if (typeof window.cfTrack === 'function') {
      window.cfTrack('community_post_published', { inquiry_type: circle });
    }
    showToast(mode === 'progress' ? 'Climb logged to feed!' : 'Post published!');
  }

  if (inlineComposer) {
    inlineComposer.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = inlineBodyInput ? inlineBodyInput.value.trim() : '';
      if (!body) {
        if (inlineBodyInput) inlineBodyInput.focus();
        showToast('Write your post or question first');
        return;
      }
      if (!state.signedIn) {
        pendingInlineSubmit = true;
        if (typeof window.cfTrack === 'function') {
          window.cfTrack('community_join_prompted');
        }
        openJoinOrProfileModal(false);
        return;
      }
      publishInlinePost();
    });
  }

  // Auth / Edit profile triggers
  const authStatusBtn = document.getElementById('auth-status-btn');
  if (authStatusBtn) {
    authStatusBtn.addEventListener('click', () => {
      pendingInlineSubmit = false;
      pendingReply = null;
      openJoinOrProfileModal(state.signedIn);
    });
  }

  const signOutBtn = document.getElementById('sign-out-btn');
  if (signOutBtn) {
    signOutBtn.addEventListener('click', () => {
      state.signedIn = false;
      state.profile = { ...DEFAULT_PROFILE };
      pendingInlineSubmit = false;
      pendingReply = null;
      saveState();
      refreshAll();
      closeModal(profileModal);
      showToast('Signed out');
    });
  }

  // Join / Save profile
  if (profileForm) {
    profileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('profile-name').value.trim();
      const email = document.getElementById('profile-email').value.trim();
      if (!name || !email) return;

      let handle = document.getElementById('profile-handle').value.trim();
      if (!handle) {
        handle = '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      } else if (!handle.startsWith('@')) {
        handle = '@' + handle;
      }

      const wasSignedIn = state.signedIn;
      state.signedIn = true;
      state.profile = {
        ...state.profile,
        name,
        email,
        handle,
        board: document.getElementById('profile-board').value
      };

      if (pendingReply) {
        const targetPost = state.posts.find(p => p.id === pendingReply.postId);
        if (targetPost) {
          if (!Array.isArray(targetPost.replies)) targetPost.replies = [];
          targetPost.replies.push({
            id: 'rep-' + Date.now(),
            authorName: state.profile.name,
            authorHandle: state.profile.handle,
            createdAt: Date.now(),
            text: pendingReply.text
          });
        }
      }

      saveState();
      refreshAll();
      closeModal(profileModal);
      if (typeof window.cfTrack === 'function') {
        window.cfTrack(wasSignedIn ? 'community_profile_updated' : 'community_joined', {}, { upgradeReason: 'community_join' });
      }

      // Sync community login/signup to shared Google Sheet (Community_Logins tab)
      const loginEndpoint = (window.CLIMBFIT_CONFIG && window.CLIMBFIT_CONFIG.formEndpoint || '').trim();
      if (loginEndpoint) {
        const ctx = typeof window.cfGetVisitorContext === 'function' ? window.cfGetVisitorContext() : {};
        fetch(loginEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            formType: 'community_login',
            eventType: wasSignedIn ? 'profile_update' : 'signup',
            submissionRef: 'CFC-' + Date.now().toString(36).toUpperCase().slice(-6),
            name,
            email,
            handle,
            board: state.profile.board,
            ...ctx
          })
        }).catch(() => {});
      }

      if (pendingInlineSubmit) {
        pendingInlineSubmit = false;
        publishInlinePost();
      } else if (pendingReply) {
        const postId = pendingReply.postId;
        pendingReply = null;
        renderThreadModal(postId);
        showToast(`Welcome, ${name}! Reply added`);
      } else {
        showToast(wasSignedIn ? 'Profile updated' : `Welcome to ClimbFit Community, ${name}!`);
      }
    });
  }

  // Delegated click handlers across the page
  document.addEventListener('click', (e) => {
    const focusCompBtn = e.target.closest('[data-focus-composer]');
    if (focusCompBtn && inlineComposer && inlineBodyInput) {
      if (['training', 'progress', 'hardware', 'facilities'].includes(activeCircle)) {
        composeCircle = activeCircle;
        syncComposePills();
      }
      inlineComposer.scrollIntoView({ behavior: 'smooth', block: 'center' });
      inlineBodyInput.focus();
      return;
    }

    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      const targetModal = document.getElementById(closeBtn.getAttribute('data-close-modal'));
      closeModal(targetModal);
      return;
    }

    if (e.target.classList && e.target.classList.contains('cf-modal-backdrop')) {
      closeModal(e.target);
      return;
    }

    const upvoteBtn = e.target.closest('[data-upvote-post]');
    if (upvoteBtn) {
      const id = upvoteBtn.getAttribute('data-upvote-post');
      const idx = state.upvotedIds.indexOf(id);
      if (idx === -1) {
        state.upvotedIds.push(id);
      } else {
        state.upvotedIds.splice(idx, 1);
      }
      saveState();
      renderFeed();
      if (activeModalPostId === id && threadModal.classList.contains('is-open')) {
        renderThreadModal(id);
      }
      return;
    }

    const saveBtn = e.target.closest('[data-save-post]');
    if (saveBtn) {
      const id = saveBtn.getAttribute('data-save-post');
      const idx = state.savedIds.indexOf(id);
      if (idx === -1) {
        state.savedIds.push(id);
        showToast('Saved to your bookmarks');
      } else {
        state.savedIds.splice(idx, 1);
      }
      saveState();
      renderFeed();
      return;
    }

    const shareBtn = e.target.closest('[data-share-post]');
    if (shareBtn) {
      const url = window.location.origin + window.location.pathname + '#' + shareBtn.getAttribute('data-share-post');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).catch(() => { });
      }
      showToast('Thread link copied to clipboard');
      return;
    }

    const deleteBtn = e.target.closest('[data-delete-post]');
    if (deleteBtn) {
      const id = deleteBtn.getAttribute('data-delete-post');
      state.posts = state.posts.filter(p => p.id !== id);
      saveState();
      refreshAll();
      showToast('Thread removed');
      return;
    }

    const openThreadBtn = e.target.closest('[data-open-thread]');
    if (openThreadBtn) {
      renderThreadModal(openThreadBtn.getAttribute('data-open-thread'));
      return;
    }

    const filterUserBtn = e.target.closest('[data-filter-user]');
    if (filterUserBtn) {
      const uid = filterUserBtn.getAttribute('data-filter-user');
      activeUserId = activeUserId === uid ? null : uid;
      renderFeed();
      return;
    }

    const filterTagBtn = e.target.closest('[data-filter-tag]');
    if (filterTagBtn) {
      const tag = filterTagBtn.getAttribute('data-filter-tag');
      activeTag = activeTag === tag ? null : tag;
      renderFeed();
      return;
    }

    if (e.target.closest('[data-clear-user]')) {
      activeUserId = null;
      renderFeed();
      return;
    }

    if (e.target.closest('[data-clear-tag]')) {
      activeTag = null;
      renderFeed();
      return;
    }
  });

  // Reply submission inside open thread modal
  document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'thread-reply-form') {
      e.preventDefault();
      if (!activeModalPostId) return;
      const input = document.getElementById('reply-input');
      const text = input ? input.value.trim() : '';
      if (!text) return;

      if (!state.signedIn) {
        pendingReply = { postId: activeModalPostId, text };
        closeModal(threadModal);
        openJoinOrProfileModal(false);
        return;
      }

      const post = state.posts.find(p => p.id === activeModalPostId);
      if (!post) return;
      if (!Array.isArray(post.replies)) post.replies = [];

      post.replies.push({
        id: 'rep-' + Date.now(),
        authorName: state.profile.name,
        authorHandle: state.profile.handle,
        createdAt: Date.now(),
        text
      });

      saveState();
      renderThreadModal(activeModalPostId);
      renderFeed();
      showToast('Reply added');
    }
  });

  // Close open modals on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      [threadModal, profileModal].forEach(m => {
        if (m && m.classList.contains('is-open')) closeModal(m);
      });
    }
  });

  // Initial render
  refreshAll();
})();
