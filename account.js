(() => {
  const game = location.pathname.split('/').pop().replace(/\.html$/, '');
  const games = {zombe:'Zombe',bunnyer:'Bunnyer',mimmerre:'Memory Match',maze:'Maze Quest','fat-man':'Fat Man','lemonade-stand':'Lemonade Stand','ice-cream-shop':'Ice Cream Shop'};
  const post = async data => {
    const res = await fetch('/api/account', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)});
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Please try again.');
    return result;
  };
  const profile = document.querySelector('.profile');
  if (!profile) {
    if (games[game]) post({action:'visit',game}).catch(() => {});
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<form method="dialog" class="idea-form"><button class="close" value="cancel" aria-label="Close">×</button><p class="eyebrow">PLAYER ACCOUNT</p><h2>Player account</h2><div class="account-signed-out"><label>Username<input name="username" autocomplete="username" maxlength="16"></label><label>Password<input name="password" type="password" autocomplete="current-password" maxlength="64"></label><p>New passwords need at least 8 characters.</p><button class="button primary" type="button" data-action="login">Log in</button> <button class="button ghost" type="button" data-action="signup">Create account</button></div><div class="account-signed-in" hidden><p class="account-greeting"></p><p>Games you have played:</p><ul class="account-history"></ul><button class="button ghost" type="button" data-action="logout">Log out</button></div><p class="account-message" role="status"></p></form>`;
  document.body.append(dialog);
  const msg = dialog.querySelector('.account-message');
  let active = null;
  async function refresh() {
    try {
      const res = await fetch('/api/account', {cache:'no-store'});
      if (!res.ok) throw new Error('Account service unavailable.');
      active = await res.json();
      dialog.querySelector('.account-signed-in').hidden = !active.signedIn;
      dialog.querySelector('.account-signed-out').hidden = !!active.signedIn;
      profile.textContent = active.signedIn ? `Hi, ${active.username}` : 'Log in / Create account';
      if (active.signedIn) {
        dialog.querySelector('.account-greeting').textContent = `Signed in as ${active.username}`;
        const list = dialog.querySelector('.account-history'); list.replaceChildren();
        const names = Object.keys(active.history || {}).map(k => games[k]).filter(Boolean);
        for (const name of names.length ? names : ['No games played yet']) { const li=document.createElement('li'); li.textContent=name; list.append(li); }
      }
    } catch { profile.textContent = 'Account unavailable'; msg.textContent = 'Accounts are temporarily unavailable.'; }
  }
  profile.onclick = () => { msg.textContent=''; dialog.showModal(); };
  dialog.addEventListener('click', async e => {
    const action = e.target.dataset.action;
    if (!action) return;
    e.target.disabled = true; msg.textContent='';
    try {
      await post({action,username:dialog.querySelector('[name=username]').value,password:dialog.querySelector('[name=password]').value});
      dialog.querySelector('[name=password]').value='';
      await refresh();
      msg.textContent = action === 'logout' ? 'Logged out.' : 'You are logged in!';
    } catch (error) { msg.textContent=error.message; } finally { e.target.disabled=false; }
  });
  refresh();
})();
