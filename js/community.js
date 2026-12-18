/* ===================================================================
   ClimbFit Community — MVP Forum, Progress Logs, Blogs & Users
   LocalStorage-backed client state + seeded community data
   =================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'cf_community_state_v2';

  const CIRCLE_META = {
    progress: { label: 'Progress & Sends', tagClass: 'tag-cyan' },
    training: { label: 'Training & Routes', tagClass: 'tag-purple' },
    hardware: { label: 'Board & App Q&A', tagClass: 'tag-yellow' },
    blogs: { label: 'Blogs & Stories', tagClass: 'tag-pink' },
    facilities: { label: 'Gyms & Schools', tagClass: 'tag-cyan' }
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
    handle: '@climber',
    role: 'Climber',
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
  let toastTimer = null;

  // DOM Elements
  const feedEl = document.getElementById('community-feed');
  const leaderboardEl = document.getElementById('weekly-leaderboard-list');
  const searchInput = document.getElementById('community-search');
  const filterIndicatorEl = document.getElementById('active-filter-indicator');
  const toastEl = document.getElementById('cf-toast');

  const composerModal = document.getElementById('composer-modal');
  const composerForm = document.getElementById('community-composer-form');
  const composerModeInput = document.getElementById('composer-mode');
  const composerProgressFields = document.getElementById('composer-progress-fields');
  const composerTitleLabel = document.getElementById('composer-title-label');
  const composerTitleInput = document.getElementById('composer-title');
  const composerCircleSelect = document.getElementById('composer-circle');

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

  function setComposerMode(mode) {
    const isProgress = mode === 'progress';
    composerModeInput.value = isProgress ? 'progress' : 'thread';

    document.querySelectorAll('.composer-type-btn').forEach(btn => {
      const active = btn.getAttribute('data-composer-mode') === (isProgress ? 'progress' : 'thread');
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (isProgress) {
      composerProgressFields.removeAttribute('hidden');
      composerTitleLabel.textContent = 'Route / Session Headline *';
      composerTitleInput.placeholder = 'e.g. Sent "Crimson Pinch" V3 cleanly after warming up';
      composerCircleSelect.value = 'progress';
    } else {
      composerProgressFields.setAttribute('hidden', '');
      composerTitleLabel.textContent = 'Thread Title *';
      composerTitleInput.placeholder = 'e.g. Best 20-minute endurance circuit on Size M?';
      if (mode === 'question') {
        composerCircleSelect.value = 'hardware';
      } else if (['training', 'hardware', 'facilities'].includes(activeCircle)) {
        composerCircleSelect.value = activeCircle;
      } else if (composerCircleSelect.value === 'progress') {
        composerCircleSelect.value = 'training';
      }
    }
  }

  function renderProfileSidebar() {
    const initials = getInitials(state.profile.name);
    const av1 = document.getElementById('composer-user-avatar');
    if (av1) av1.textContent = initials;

    const postingAs = document.getElementById('composer-posting-as');
    if (postingAs) postingAs.textContent = state.profile.name;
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
          <button type="button" class="btn btn-primary" data-open-composer="thread" style="padding:0.5rem 1.15rem;font-size:0.85rem;">+ Start First Thread</button>
        </div>
      `;
      return;
    }

    feedEl.innerHTML = posts.map(post => {
      const circleInfo = CIRCLE_META[post.circle] || { label: 'Community', tagClass: 'tag-cyan' };
      const isUpvoted = state.upvotedIds.includes(post.id);
      const isSaved = state.savedIds.includes(post.id);
      const upvoteCount = post.upvotes + (isUpvoted ? 1 : 0);
      const replyCount = Array.isArray(post.replies) ? post.replies.length : 0;
      const truncatedBody = post.body.length > 260 ? `${post.body.slice(0, 260).trim()}…` : post.body;

      return `
        <article class="thread-card" data-post-id="${escapeHtml(post.id)}">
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
                  ${post.authorRole ? `<span class="role-badge ${escapeHtml(post.authorBadgeClass || '')}">${escapeHtml(post.authorRole)}</span>` : ''}
                </div>
                <span class="thread-submeta">${escapeHtml(post.authorHandle)} · ${escapeHtml(formatRelativeTime(post.createdAt))}</span>
              </div>
            </div>
            <span class="tag ${escapeHtml(circleInfo.tagClass)}" style="font-size:0.68rem;">${escapeHtml(circleInfo.label)}</span>
          </header>

          <h3 class="thread-title" data-open-thread="${escapeHtml(post.id)}">${escapeHtml(post.title)}</h3>
          <p class="thread-body">${escapeHtml(truncatedBody)}</p>

          ${post.type === 'progress' ? renderProgressMetrics(post.progress) : ''}

          ${post.image ? `
            <div class="thread-media-wrap" data-open-thread="${escapeHtml(post.id)}">
              <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy">
            </div>
          ` : ''}

          ${Array.isArray(post.tags) && post.tags.length ? `
            <div class="thread-tags">
              ${post.tags.map(t => `<button type="button" class="thread-tag-chip" data-filter-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`).join('')}
            </div>
          ` : ''}

          <footer class="thread-actions">
            <div class="thread-actions-left">
              <button type="button" class="action-pill ${isUpvoted ? 'is-active' : ''}" data-upvote-post="${escapeHtml(post.id)}" aria-pressed="${isUpvoted}">
                ▲ <span>${upvoteCount}</span>
              </button>
              <button type="button" class="action-pill" data-open-thread="${escapeHtml(post.id)}">
                💬 <span>${replyCount} ${replyCount === 1 ? 'Reply' : 'Replies'}</span>
              </button>
              <button type="button" class="action-pill ${isSaved ? 'is-saved' : ''}" data-save-post="${escapeHtml(post.id)}" aria-pressed="${isSaved}">
                ${isSaved ? '★ Saved' : '☆ Save'}
              </button>
              <button type="button" class="action-pill" data-share-post="${escapeHtml(post.id)}">
                Share
              </button>
            </div>
            <div style="display:flex;align-items:center;gap:0.5rem;">
              ${post.authorId === 'me' ? `
                <button type="button" class="action-pill btn-danger-ghost" data-delete-post="${escapeHtml(post.id)}">Delete</button>
              ` : ''}
              <button type="button" class="action-pill" data-open-thread="${escapeHtml(post.id)}" style="color:var(--accent-cyan);">
                ${post.type === 'blog' ? 'Read Story →' : 'Open Thread →'}
              </button>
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
        <span class="tag ${escapeHtml(circleInfo.tagClass)}" style="font-size:0.7rem;">${escapeHtml(circleInfo.label)}</span>
        <span style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(formatRelativeTime(post.createdAt))}</span>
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
            ${post.authorRole ? `<span class="role-badge ${escapeHtml(post.authorBadgeClass || '')}">${escapeHtml(post.authorRole)}</span>` : ''}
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
            <label for="reply-input">Add a reply as ${escapeHtml(state.profile.name)}</label>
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

  // Circle click handlers
  document.querySelectorAll('.circle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.circle-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeCircle = btn.getAttribute('data-circle') || 'all';
      renderFeed();
    });
  });

  // Sort tabs handlers
  document.querySelectorAll('.feed-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.feed-tab-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      activeSort = btn.getAttribute('data-sort') || 'latest';
      renderFeed();
    });
  });

  // Live search
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderFeed();
    });
  }

  // Composer type switcher
  document.querySelectorAll('.composer-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setComposerMode(btn.getAttribute('data-composer-mode'));
    });
  });

  // Edit profile button
  const editProfileBtn = document.getElementById('edit-profile-btn');
  if (editProfileBtn) {
    editProfileBtn.addEventListener('click', () => {
      document.getElementById('profile-name').value = state.profile.name;
      document.getElementById('profile-handle').value = state.profile.handle;
      document.getElementById('profile-role').value = state.profile.role;
      document.getElementById('profile-board').value = state.profile.board;
      openModal(profileModal);
    });
  }

  // Save profile
  if (profileForm) {
    profileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('profile-name').value.trim();
      if (!name) return;
      let handle = document.getElementById('profile-handle').value.trim();
      if (!handle) {
        handle = '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      } else if (!handle.startsWith('@')) {
        handle = '@' + handle;
      }

      state.profile = {
        ...state.profile,
        name,
        handle,
        role: document.getElementById('profile-role').value,
        board: document.getElementById('profile-board').value
      };
      saveState();
      refreshAll();
      closeModal(profileModal);
      showToast('Climber profile updated');
    });
  }

  // Submit new thread / progress log
  if (composerForm) {
    composerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const mode = composerModeInput.value === 'progress' ? 'progress' : 'thread';
      const title = composerTitleInput.value.trim();
      const body = document.getElementById('composer-body').value.trim();
      if (!title || !body) return;

      const rawTags = document.getElementById('composer-tags').value
        .split(',')
        .map(t => t.trim().replace(/^#/, '').toLowerCase())
        .filter(Boolean)
        .slice(0, 4);

      const newPost = {
        id: 'post-' + Date.now(),
        type: mode,
        circle: composerCircleSelect.value || (mode === 'progress' ? 'progress' : 'training'),
        authorId: 'me',
        authorName: state.profile.name,
        authorHandle: state.profile.handle,
        authorRole: state.profile.role,
        authorBadgeClass: state.profile.role === 'PE Coach' ? 'role-coach' : (state.profile.role === 'Route Setter' ? 'role-setter' : ''),
        avatarClass: state.profile.avatarClass,
        createdAt: Date.now(),
        title,
        body,
        tags: rawTags,
        upvotes: 1,
        replies: []
      };

      if (mode === 'progress') {
        newPost.progress = {
          grade: document.getElementById('progress-grade').value,
          board: document.getElementById('progress-board').value,
          angle: document.getElementById('progress-angle').value,
          milestone: document.getElementById('progress-milestone').value.trim() || 'Session logged'
        };
      }

      state.posts.unshift(newPost);
      state.upvotedIds.push(newPost.id);
      saveState();

      composerForm.reset();
      activeCircle = 'all';
      activeUserId = null;
      activeTag = null;
      activeSort = 'latest';

      document.querySelectorAll('.circle-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-circle') === 'all');
      });
      document.querySelectorAll('.feed-tab-btn').forEach(b => {
        const isLatest = b.getAttribute('data-sort') === 'latest';
        b.classList.toggle('active', isLatest);
        b.setAttribute('aria-selected', String(isLatest));
      });

      closeModal(composerModal);
      refreshAll();
      showToast(mode === 'progress' ? 'Progress logged to feed!' : 'Thread published!');
    });
  }

  // Delegated click handlers across the page
  document.addEventListener('click', (e) => {
    const openCompBtn = e.target.closest('[data-open-composer]');
    if (openCompBtn) {
      setComposerMode(openCompBtn.getAttribute('data-open-composer'));
      openModal(composerModal);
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
      [composerModal, threadModal, profileModal].forEach(m => {
        if (m && m.classList.contains('is-open')) closeModal(m);
      });
    }
  });

  // Initial render
  refreshAll();
})();
