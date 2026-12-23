const games = [
  { name: 'Zombe', description: 'Survive 20 zombie waves.', icon: '🧟', tag: 'PLAY' },
  { name: 'Bunnyer', description: 'Hop home through the habitat!', icon: '🐰', tag: 'PLAY' },
  { name: 'Memory Match', description: 'Find all the matching pairs.', icon: '🃏', tag: 'PLAY' },
  { name: 'Maze Quest', description: 'Find the treasure in the maze.', icon: '🗺️', tag: 'NEW' },
  { name: 'Fat Man', description: 'Feed burgers until the chair breaks!', icon: '🍔', tag: 'PLAY' },
  { name: 'Lemonade Stand', description: 'Sell drinks and unlock new flavors!', icon: '🍋', tag: 'NEW' },
  { name: 'Ice Cream Shop', description: 'Make the perfect frozen treat!', icon: '🍦', tag: 'NEW' }
];

const gamesGrid = document.querySelector('#gamesGrid');
const toast = document.querySelector('#toast');
const dialog = document.querySelector('#ideaDialog');
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

function renderGames() {
  gamesGrid.innerHTML = games.map((game, index) => `
    <article class="game-card" tabindex="0" data-index="${index}">
      <div class="game-art"><span>${game.icon}</span></div>
      <div class="game-info"><span class="tag">${game.tag}</span><h3>${game.name}</h3><p>${game.description}</p></div>
    </article>`).join('');
}

renderGames();

gamesGrid.addEventListener('click', event => {
  const card = event.target.closest('.game-card');
  if (!card) return;
  const game = games[card.dataset.index];
  if (game.name === 'Zombe') window.location.href = 'zombe.html';
  else if (game.name === 'Bunnyer') window.location.href = 'bunnyer.html';
  else if (game.name === 'Memory Match') window.location.href = 'mimmerre.html';
  else if (game.name === 'Maze Quest') window.location.href = 'maze.html';
  else if (game.name === 'Fat Man') window.location.href = 'fat-man.html';
  else if (game.name === 'Lemonade Stand') window.location.href = 'lemonade-stand.html';
  else if (game.name === 'Ice Cream Shop') window.location.href = 'ice-cream-shop.html';
  else showToast(`${game.name} is coming soon — you're first in line!`);
});

document.querySelector('#surpriseButton').addEventListener('click', () => {
  const pick = games[Math.floor(Math.random() * games.length)];
  document.querySelector('#games').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => showToast(`Try ${pick.name}!`), 450);
});

document.querySelector('#viewAll').addEventListener('click', () => showToast('More worlds are on their way!'));
document.querySelector('#ideaButton').addEventListener('click', () => dialog.showModal());
dialog.addEventListener('close', () => {
  if (dialog.returnValue === 'default') {
    const name = document.querySelector('#ideaName').value.trim();
    if (name) { showToast(`“${name}” is saved in Jaxson's Design Lab!`); document.querySelector('.idea-form').reset(); }
  }
});

const commentStyle = document.createElement('style');
commentStyle.textContent = `.comment-corner{margin:0 42px 55px;padding:25px 29px;border:1px solid #ffffff18;border-radius:22px;background:#151d3b}.comment-corner h2{font:700 27px Fredoka;margin:0}.comment-corner p{color:#afb8d7;margin:5px 0 14px;font-weight:700}.comment-form{display:flex;gap:9px}.comment-form input{min-width:0;flex:1;border:1px solid #ffffff24;background:#0e1530;color:#fff;border-radius:10px;padding:11px;font:600 14px Nunito}.comment-form button{border:0;border-radius:10px;background:#c9ff5c;color:#15203b;padding:10px 14px;font:900 13px Nunito;cursor:pointer}.comment-list{display:grid;gap:8px;margin-top:15px}.comment{border-radius:10px;background:#20294c;padding:9px 12px;color:#eaf0ff;font-size:13px;font-weight:700}.comment small{color:#c9ff5c;margin-right:7px}@media(max-width:720px){.comment-corner{margin:0 20px 35px}.comment-form{flex-direction:column}}`;
document.head.append(commentStyle);
const commentCorner = document.createElement('section');
commentCorner.className = 'comment-corner';
commentCorner.innerHTML = `<p class="eyebrow">ARCADE CHAT</p><h2>Comment Corner</h2><p>Leave Jaxson an idea or say what game you like!</p><form class="comment-form"><input maxlength="100" aria-label="Your comment" placeholder="Type a comment..." required /><button>Post comment</button></form><div class="comment-list"></div>`;
document.querySelector('main').append(commentCorner);
const commentList = commentCorner.querySelector('.comment-list');
const savedComments = JSON.parse(localStorage.getItem('jaxsons-arcade-comments') || '[]');
function renderComments(){commentList.innerHTML=savedComments.slice(-5).reverse().map(comment=>`<div class="comment"><small>✦</small>${comment.replace(/[&<>]/g, character=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[character]))}</div>`).join('') || '<div class="comment">Be the first to leave a comment!</div>'}
commentCorner.querySelector('form').addEventListener('submit', event => {event.preventDefault();const input=commentCorner.querySelector('input');const comment=input.value.trim();if(!comment)return;savedComments.push(comment);localStorage.setItem('jaxsons-arcade-comments',JSON.stringify(savedComments));input.value='';renderComments();showToast('Comment posted!')});
renderComments();

async function renderSharedComments() {
  try {
    const response = await fetch('/api/comments');
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Could not load comments');
    commentList.innerHTML = payload.comments.map(({ body }) => `<div class="comment"><small>✦</small>${body.replace(/[&<>]/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[character]))}</div>`).join('') || '<div class="comment">Be the first to leave a comment!</div>';
  } catch {
    commentList.innerHTML = '<div class="comment">Comments are loading soon!</div>';
  }
}
commentCorner.querySelector('form').addEventListener('submit', async event => {
  event.preventDefault(); event.stopImmediatePropagation();
  const input = commentCorner.querySelector('input'); const body = input.value.trim();
  if (!body) return;
  const response = await fetch('/api/comments', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({body}) });
  if (!response.ok) { showToast('Could not post that comment.'); return; }
  input.value = ''; showToast('Comment posted for everyone!'); renderSharedComments();
}, true);
renderSharedComments();
